# Cattle AI — Breed Identification & Disease Detection Web App

## Quick Setup
1. Unzip `cattle_models_bundle.zip` (downloaded from Google Colab) into the `exported_models/` folder.
2. Install Python dependencies:
   ```bash
   pip install -r requirements.txt
   ```
3. Start the Flask server:
   ```bash
   python app.py
   ```
4. Open `http://127.0.0.1:5000` in your browser.

## Included Files
- `app.py` — Flask backend loading both MobileNetV2 `.keras` models + YOLOv8n detector
- `index.html` — Home page
- `prediction.html`, `image-prediction.html`, `video-prediction.html`, `camera-capture.html` — Cattle Breed Identification (Image, Video, Camera)
- `disease-prediction.html`, `disease-image.html`, `disease-video.html`, `disease-camera.html` — Cattle Disease Detection (Image, Video, Camera)
- `analysis.html` — Model Performance Graphs (Breed & Disease tabs)
- `information.html` — 50 Indian Cattle Breeds encyclopedia
- `contact.html` — MIT AOE project contact page
- `breeds-data.js`, `diseases-data.js`, `charts.js`, `script.js`, `style.css` — Modular frontend assets
