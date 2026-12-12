# Cattle AI — Breed Identification & Disease Detection System







An end-to-end deep learning web application built as a final-year B.E. engineering project at **MIT Academy of Engineering (MIT AOE), Alandi, Pune**. Cattle AI combines **YOLOv8n** object detection with dual **MobileNetV2** classifiers to identify **50 Indian cattle breeds** and screen for common cattle diseases (**Lumpy Skin Disease, Foot-and-Mouth Disease, Mastitis, and Healthy Cow**) across images, videos, and live webcam feeds.



## Problem Statement

Accurate breed identification and early disease screening are critical for dairy productivity, breeding programs, and herd health across India. Manual identification requires veterinary or livestock expertise that is often unavailable in rural areas. Cattle AI provides a lightweight, browser-accessible system that runs locally on standard hardware, filters out non-cattle uploads, and presents breed characteristics, disease advisories, and evaluation graphs in multiple Indian languages.

## System Architecture

Cattle AI uses a **two-stage computer vision pipeline** served through a Flask backend:

1. **Stage 1 — Cattle Detection & Cropping (YOLOv8n):**
   - Runs `yolov8n.pt` (COCO class ID `19` for cattle) on every uploaded image, sampled video frame, or webcam capture.
   - Selects the largest detected cow bounding box, adds a 5% spatial margin, and crops the region of interest for classification.
   - In **Breed mode**, strictly rejects non-cattle photos (`"Not a cattle image"`).
   - In **Disease mode**, uses a close-up fallback when no person is detected so tight skin/udder lesion photos are still analyzed accurately.
2. **Stage 2 — Fine-Grained Classification (Dual MobileNetV2 Models):**
   - **Breed Classifier (`breed_mobilenetv2.keras`):** Trained on 50 Indian cattle breeds using ImageNet transfer learning (`224x224` RGB input, warmup + fine-tuning phases).
   - **Disease Classifier (`disease_mobilenetv2.keras`):** Trained on CowHealth-6K and normalized at inference time into 4 clinical categories (*Healthy Cow*, *Lumpy Skin Disease (LSD)*, *Foot-and-Mouth Disease (FMD)*, and *Mastitis*).
3. **Stage 3 — Web Interface & Analytics:**
   - Displays Top-1 prediction, confidence score, Top-3 candidates, inline breed/disease profile cards, veterinary guidance, and interactive performance charts.



## Key Features

- **50-Breed Identification:** Recognizes 50 Indian cattle breeds with inline origin, milk yield, traits, and habitat cards.
- **Cattle Disease Screening:** Screens for Lumpy Skin Disease, Foot-and-Mouth Disease, Mastitis, and Healthy Cow with severity badges, symptoms, and immediate care advisories.
- **Multi-Modal Input:** Supports **Image Upload**, **Video Upload** (multi-frame majority voting), and **Live Camera Capture** for both Breed and Disease modes.
- **Interactive Analysis Dashboard:** Reads `exported_models/model_metrics.json` to display dataset splits, accuracy, precision, recall, F1-score, and per-task charts.
- **Multilingual UI:** Integrated Google Translate widget supporting English, Hindi, Marathi, Gujarati, Kannada, Tamil, Telugu, and Bengali.
- **Offline Demo Fallback:** Static pages gracefully fall back to demo mode if the Flask server is not running (useful for GitHub Pages previews).

## Screenshots

| Breed Image Prediction | Disease Detection |
| :---: | :---: |
|  |  |

| Model Analysis Dashboard | Breed & Disease Information Hub |
| :---: | :---: |
|  |  |

## Datasets & Model Performance

Both models were trained in Google Colab using a stratified **70% Train / 15% Validation / 15% Test** split (`SEED = 42`) with balanced class weights and MobileNetV2 transfer learning.

| Model | Dataset | Images | Classes | Test Accuracy | Precision | Recall | F1-Score |
| :--- | :--- | ---: | ---: | ---: | ---: | ---: | ---: |
| **Breed Classifier** | Indian Cattle Image Dataset (`atharvadarpude`) | 8,531 | 50 | 58.99% | 61.04% | 58.99% | 58.97% |
| **Disease Classifier** | CowHealth-6K (`drtawfikrrahman`) | 4,367 | 6 raw (4 merged) | 68.74% | 71.96% | 68.74% | 69.60% |

*Context:* Across 50 visually similar cattle breeds, random-chance accuracy is **2.0%**, so 58.99% Top-1 accuracy represents nearly a **30x** improvement over baseline while staying fast enough for local CPU inference.



## Project Structure

```text
cattle_ai_webpage/
├── app.py                        # Flask backend + YOLOv8n + MobileNetV2 inference API
├── requirements.txt              # Python dependencies
├── index.html                    # Landing page
├── prediction.html               # Breed prediction mode hub
├── image-prediction.html         # Breed image upload & prediction
├── video-prediction.html         # Breed video frame-sampling prediction
├── camera-capture.html           # Breed live camera prediction
├── disease-prediction.html       # Disease detection mode hub
├── disease-image.html            # Disease image upload & screening
├── disease-video.html            # Disease video screening
├── disease-camera.html           # Disease live camera screening
├── analysis.html                 # Model performance graphs & dataset split view
├── information.html              # Searchable 50-breed & disease reference guide
├── contact.html                  # Team & project contact page
├── style.css                     # Glassmorphism dark theme & smooth scroll transitions
├── script.js                     # Frontend API controller, webcam & UI interactions
├── charts.js                     # Dynamic performance & split chart renderer
├── breeds-data.js                # Structured metadata for all 50 Indian cattle breeds
├── diseases-data.js              # Clinical profiles & advisories for cattle diseases
├── screenshots/                  # README preview screenshots
└── exported_models/
    ├── breed_mobilenetv2.keras   # Trained 50-class breed model
    ├── breed_classes.json        # Ordered breed class labels
    ├── disease_mobilenetv2.keras # Trained CowHealth-6K disease model
    ├── disease_classes.json      # Ordered disease class labels
    └── model_metrics.json        # Evaluation metrics displayed on analysis.html
```

## API Endpoints

| Endpoint | Method | Description |
| :--- | :--- | :--- |
| `/api/status` | `GET` | Returns model load status (`breed_model`, `disease_model`, `yolo_detector`) |
| `/api/metrics` | `GET` | Serves evaluation metrics from `exported_models/model_metrics.json` |
| `/api/predict` | `POST` | Runs YOLOv8n + MobileNetV2 on an uploaded image (`image`, `mode=breed|disease`) |
| `/api/predict-video` | `POST` | Samples video frames and aggregates predictions (`video`, `mode=breed|disease`) |

## Local Setup & Installation

### 1. Clone the Repository

```bash
git clone https://github.com/<your-username>/cattle-ai-breed-disease-detection.git
cd cattle-ai-breed-disease-detection
```

### 2. Install Dependencies

```bash
pip install -r requirements.txt
pip install --upgrade keras
```

*(Upgrading `keras` ensures compatibility with models saved in Google Colab Keras 3.15+.)*

### 3. Verify Model Files

Confirm these five files are inside `exported_models/`:
- `breed_mobilenetv2.keras`
- `breed_classes.json`
- `disease_mobilenetv2.keras`
- `disease_classes.json`
- `model_metrics.json`

### 4. Run the Application

```bash
python app.py
```

Open `http://127.0.0.1:5000` in your browser. On startup, the terminal confirms:

```text
[OK] Loaded Breed model (50 classes)
[OK] Loaded Disease model (6 classes)
[OK] Loaded YOLOv8n cattle detector
```

## Disclaimer

This system is developed strictly for **academic and research purposes**. Automated predictions may be inaccurate depending on lighting, camera angle, or image quality. Always consult a qualified veterinarian before diagnosing or treating any animal.

## Authors

Developed by final-year B.E. students at **MIT Academy of Engineering (MIT AOE), Alandi, Pune**.
