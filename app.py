import io
import json
import os
import tempfile
from collections import Counter
from pathlib import Path

import cv2
import numpy as np
from flask import Flask, jsonify, request, send_from_directory
from PIL import Image

BASE_DIR = Path(__file__).resolve().parent
MODEL_DIR = BASE_DIR / "exported_models"
IMG_SIZE = (224, 224)

app = Flask(__name__, static_folder=".")

# ── Load TensorFlow / Keras 3 Models (Breed + Disease) ──────────────────────
breed_model = None
disease_model = None
breed_classes = []
disease_classes = []
yolo_detector = None
load_notes = []

try:
    import tensorflow as tf
    from tensorflow import keras
    from tensorflow.keras.applications.mobilenet_v2 import preprocess_input

    custom_objs = {"preprocess_input": preprocess_input}

    breed_model_path = MODEL_DIR / "breed_mobilenetv2.keras"
    breed_classes_path = MODEL_DIR / "breed_classes.json"
    if breed_model_path.exists() and breed_classes_path.exists():
        breed_model = keras.models.load_model(
            breed_model_path, custom_objects=custom_objs, safe_mode=False
        )
        breed_classes = json.loads(breed_classes_path.read_text(encoding="utf-8"))
        print(f"[OK] Loaded Breed model ({len(breed_classes)} classes)")
    else:
        load_notes.append("breed_mobilenetv2.keras / breed_classes.json not found in exported_models/")

    disease_model_path = MODEL_DIR / "disease_mobilenetv2.keras"
    disease_classes_path = MODEL_DIR / "disease_classes.json"
    if disease_model_path.exists() and disease_classes_path.exists():
        disease_model = keras.models.load_model(
            disease_model_path, custom_objects=custom_objs, safe_mode=False
        )
        disease_classes = json.loads(disease_classes_path.read_text(encoding="utf-8"))
        print(f"[OK] Loaded Disease model ({len(disease_classes)} classes)")
    else:
        load_notes.append("disease_mobilenetv2.keras / disease_classes.json not found in exported_models/")
except Exception as exc:
    load_notes.append(f"TensorFlow load warning: {exc}")
    print("[WARN]", exc)

try:
    from ultralytics import YOLO

    yolo_detector = YOLO("yolov8n.pt")
    print("[OK] Loaded YOLOv8n cattle detector")
except Exception as exc:
    load_notes.append(f"YOLO optional fallback active: {exc}")
    print("[INFO] Running without YOLO cropper:", exc)

COW_CLASS_ID = 19
PERSON_CLASS_ID = 0

DISEASE_NAME_NORMALIZE = {
    "healthycows_1": "Healthy Cow",
    "healthycows_2": "Healthy Cow",
    "healthy_cow": "Healthy Cow",
    "lumpycows-1": "Lumpy Skin Disease (LSD)",
    "lumpycows-2": "Lumpy Skin Disease (LSD)",
    "lumpy_skin_disease": "Lumpy Skin Disease (LSD)",
    "foot-and-mouth": "Foot-and-Mouth Disease (FMD)",
    "foot_and_mouth_disease": "Foot-and-Mouth Disease (FMD)",
    "mastitis": "Mastitis",
}

DISEASE_ADVISORY = {
    "Healthy Cow": "No visible disease symptoms detected. Maintain regular vaccination and hygiene.",
    "Mastitis": "Possible Mastitis (udder inflammation). Isolate milk, apply warm compress, and consult a veterinarian promptly.",
    "Lumpy Skin Disease (LSD)": "Possible Lumpy Skin Disease (LSD). Isolate the animal immediately, control flies/mosquitoes, and contact a vet.",
    "Foot-and-Mouth Disease (FMD)": "Possible Foot-and-Mouth Disease (FMD). Quarantine immediately, disinfect premises, and alert local veterinary authorities.",
}


def detect_and_crop_cattle(rgb_img: np.ndarray, allow_closeup_fallback: bool = False, conf_thresh: float = 0.30):
    if yolo_detector is None:
        return True, rgb_img, None, 1.0

    results = yolo_detector.predict(rgb_img, conf=conf_thresh, verbose=False)[0]
    cow_boxes = []
    person_detected = False

    if results.boxes is not None:
        for box in results.boxes:
            cls_id = int(box.cls[0])
            score = float(box.conf[0])
            x1, y1, x2, y2 = map(int, box.xyxy[0].tolist())
            if cls_id == COW_CLASS_ID:
                area = max(1, (x2 - x1) * (y2 - y1))
                cow_boxes.append((area, score, (x1, y1, x2, y2)))
            elif cls_id == PERSON_CLASS_ID and score > 0.50:
                person_detected = True

    if cow_boxes:
        cow_boxes.sort(key=lambda t: t[0], reverse=True)
        _, det_conf, (x1, y1, x2, y2) = cow_boxes[0]
        h, w = rgb_img.shape[:2]
        pad_x, pad_y = int(0.05 * (x2 - x1)), int(0.05 * (y2 - y1))
        x1, y1 = max(0, x1 - pad_x), max(0, y1 - pad_y)
        x2, y2 = min(w, x2 + pad_x), min(h, y2 + pad_y)
        return True, rgb_img[y1:y2, x1:x2], [x1, y1, x2, y2], det_conf

    if allow_closeup_fallback and not person_detected:
        return True, rgb_img, None, 0.0

    return False, None, None, 0.0


def predict_rgb_array(rgb_img: np.ndarray, mode: str = "breed", conf_threshold: float = 0.55):
    mode = "disease" if str(mode).lower() == "disease" else "breed"
    model = breed_model if mode == "breed" else disease_model
    classes = breed_classes if mode == "breed" else disease_classes

    if model is None or not classes:
        return {
            "error": f"{mode.title()} model not found in exported_models/. Unzip cattle_models_bundle.zip into exported_models/ and restart app.py.",
            "model_loaded": False,
        }, 503

    is_cattle, crop, bbox, det_conf = detect_and_crop_cattle(
        rgb_img, allow_closeup_fallback=(mode == "disease")
    )
    if not is_cattle:
        return {
            "mode": mode,
            "is_cattle": False,
            "label": "Not a cattle image",
            "raw_label": "",
            "confidence": 0.0,
            "top3": [],
            "message": "No cow or buffalo detected. Please upload a clear cattle photo.",
        }, 200

    resized = cv2.resize(crop, IMG_SIZE, interpolation=cv2.INTER_LINEAR)
    arr = np.expand_dims(resized.astype(np.float32), axis=0)
    probs = model.predict(arr, verbose=0)[0]

    top_idx = np.argsort(probs)[::-1][:3]
    top3 = []
    for i in top_idx:
        raw_lbl = classes[int(i)]
        disp_lbl = DISEASE_NAME_NORMALIZE.get(raw_lbl.lower(), raw_lbl) if mode == "disease" else raw_lbl
        top3.append({"label": disp_lbl, "raw_label": raw_lbl, "confidence": round(float(probs[int(i)]) * 100, 2)})

    best_label = top3[0]["label"]
    best_raw = top3[0]["raw_label"]
    best_conf = top3[0]["confidence"]
    status = "confident" if (best_conf / 100.0) >= conf_threshold else "uncertain"

    result = {
        "mode": mode,
        "model_loaded": True,
        "is_cattle": True,
        "status": status,
        "label": best_label,
        "raw_label": best_raw,
        "confidence": best_conf,
        "detector_confidence": round(det_conf * 100, 2),
        "bbox": bbox,
        "top3": top3,
    }
    if mode == "disease":
        result["advisory"] = DISEASE_ADVISORY.get(best_label, "Consult a veterinarian for confirmation.")
    return result, 200


# ── Page Routes ─────────────────────────────────────────────────────────────
@app.route("/")
def home():
    return send_from_directory(BASE_DIR, "index.html")


@app.route("/<path:filename>")
def static_files(filename):
    target = BASE_DIR / filename
    if target.exists() and target.is_file():
        return send_from_directory(BASE_DIR, filename)
    return "File not found", 404


# ── API Endpoints ───────────────────────────────────────────────────────────
@app.route("/api/status", methods=["GET"])
def api_status():
    return jsonify({
        "breed_model_loaded": breed_model is not None,
        "disease_model_loaded": disease_model is not None,
        "yolo_loaded": yolo_detector is not None,
        "breed_classes_count": len(breed_classes),
        "disease_classes_count": len(disease_classes),
        "notes": load_notes,
    })


@app.route("/api/metrics", methods=["GET"])
def api_metrics():
    metrics_file = MODEL_DIR / "model_metrics.json"
    if metrics_file.exists():
        return jsonify(json.loads(metrics_file.read_text(encoding="utf-8")))
    return jsonify({
        "breed": {
            "task": "Breed",
            "num_classes": 50,
            "accuracy": 54.55,
            "precision": 58.97,
            "recall": 54.55,
            "f1_score": 54.62,
        },
        "disease": {
            "task": "Disease",
            "num_classes": 6,
            "accuracy": 60.66,
            "precision": 66.95,
            "recall": 60.66,
            "f1_score": 62.46,
        },
    })


@app.route("/api/predict", methods=["POST"])
def api_predict():
    if "image" not in request.files:
        return jsonify({"error": "No image file provided"}), 400
    mode = request.form.get("mode", "breed")
    file = request.files["image"]
    img = Image.open(io.BytesIO(file.read())).convert("RGB")
    result, status_code = predict_rgb_array(np.array(img), mode=mode)
    return jsonify(result), status_code


@app.route("/api/predict-video", methods=["POST"])
def api_predict_video():
    if "video" not in request.files:
        return jsonify({"error": "No video file provided"}), 400
    mode = request.form.get("mode", "breed")
    vid_file = request.files["video"]

    with tempfile.NamedTemporaryFile(delete=False, suffix=".mp4") as tmp:
        vid_file.save(tmp.name)
        tmp_path = tmp.name

    try:
        cap = cv2.VideoCapture(tmp_path)
        frame_idx = 0
        predictions = []
        total_sampled = 0
        cattle_frames = 0

        while cap.isOpened() and total_sampled < 20:
            ret, frame = cap.read()
            if not ret:
                break
            if frame_idx % 15 == 0:
                total_sampled += 1
                rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
                res, code = predict_rgb_array(rgb, mode=mode)
                if code != 200:
                    cap.release()
                    return jsonify(res), code
                if res.get("is_cattle"):
                    cattle_frames += 1
                    predictions.append(res)
            frame_idx += 1
        cap.release()
    finally:
        if os.path.exists(tmp_path):
            os.remove(tmp_path)

    if not predictions:
        return jsonify({
            "mode": mode,
            "is_cattle": False,
            "label": "Not a cattle video",
            "confidence": 0.0,
            "frames_analyzed": total_sampled,
            "cattle_frames": 0,
            "top3": [],
            "message": "No cattle detected in sampled video frames.",
        }), 200

    score_map = Counter()
    for p in predictions:
        score_map[p["label"]] += p["confidence"]

    ranked = score_map.most_common(3)
    best_lbl = ranked[0][0]
    matching = [p["confidence"] for p in predictions if p["label"] == best_lbl]
    avg_conf = round(float(np.mean(matching)), 2)

    return jsonify({
        "mode": mode,
        "model_loaded": True,
        "is_cattle": True,
        "status": "confident" if avg_conf >= 55 else "uncertain",
        "label": best_lbl,
        "raw_label": best_lbl,
        "confidence": avg_conf,
        "frames_analyzed": total_sampled,
        "cattle_frames": cattle_frames,
        "top3": [{"label": lbl, "confidence": round(sc / len(predictions), 2)} for lbl, sc in ranked],
        "advisory": DISEASE_ADVISORY.get(best_lbl, "") if mode == "disease" else "",
    }), 200


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=True)
