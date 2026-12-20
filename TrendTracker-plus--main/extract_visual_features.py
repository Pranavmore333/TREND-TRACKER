import cv2
import numpy as np
import argparse
import json
from pathlib import Path

def extract_visual_features(video_path):
    model_paths = [Path("yolov3.weights"), Path("yolov3.cfg"), Path("coco.names")]
    net = None
    classes = []

    if all(path.is_file() for path in model_paths):
        try:
            net = cv2.dnn.readNet(str(model_paths[0]), str(model_paths[1]))
            with model_paths[2].open("r", encoding="utf-8") as model_file:
                classes = [line.strip() for line in model_file]
        except cv2.error as error:
            print(f"Warning: YOLOv3 could not be loaded; object detection skipped: {error}")
            net = None
    else:
        print("Warning: YOLOv3 model files are missing; object detection skipped.")

    if net is not None:
        layer_names = net.getLayerNames()
        output_layers = [layer_names[i - 1] for i in net.getUnconnectedOutLayers()]
    else:
        output_layers = []

    cap = cv2.VideoCapture(video_path)
    if not cap.isOpened():
        print("Error opening video file")
        return

    total_frames_analyzed = 0
    total_brightness = 0
    object_counts = {}
    frame_rate = cap.get(cv2.CAP_PROP_FPS)
    frame_interval = max(1, int(round(frame_rate))) if frame_rate > 0 else 1

    while cap.isOpened():
        frame_id = int(cap.get(cv2.CAP_PROP_POS_FRAMES))
        ret, frame = cap.read()
        if not ret:
            break

        if frame_id % frame_interval == 0:
            total_frames_analyzed += 1
            total_brightness += np.mean(cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY))

            if net is None:
                continue

            blob = cv2.dnn.blobFromImage(frame, 0.00392, (416, 416), (0, 0, 0), True, crop=False)
            net.setInput(blob)
            outs = net.forward(output_layers)

            for out in outs:
                for detection in out:
                    scores = detection[5:]
                    class_id = np.argmax(scores)
                    confidence = scores[class_id]
                    if confidence > 0.5:
                        label = str(classes[class_id])
                        object_counts[label] = object_counts.get(label, 0) + 1

    cap.release()

    if total_frames_analyzed > 0:
        avg_brightness = total_brightness / total_frames_analyzed
    else:
        avg_brightness = 0

    top_5_objects = dict(sorted(object_counts.items(), key=lambda item: item[1], reverse=True)[:5])

    features = {
        "object_counts": top_5_objects,
        "avg_brightness": avg_brightness,
        "object_detection_available": net is not None
    }

    print(json.dumps(features, indent=4))

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description='Extract visual features from a video.')
    parser.add_argument('video_path', help='Path to the video file.')
    args = parser.parse_args()
    extract_visual_features(args.video_path)