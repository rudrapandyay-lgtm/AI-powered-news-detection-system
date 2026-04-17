from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS
from model import predict, train_model, get_metadata
import os

FRONTEND_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'frontend')

app = Flask(__name__, static_folder=FRONTEND_DIR, static_url_path='')
CORS(app, resources={r"/api/*": {"origins": "*"}})


@app.route('/')
def index():
    return send_from_directory(FRONTEND_DIR, 'index.html')

@app.route('/<path:path>')
def serve_static(path):
    if os.path.exists(os.path.join(FRONTEND_DIR, path)):
        return send_from_directory(FRONTEND_DIR, path)
    return send_from_directory(FRONTEND_DIR, 'index.html')


@app.route('/api/analyze', methods=['POST'])
def analyze():
    """
    Analyzes submitted news text and returns a FAKE / REAL prediction
    with confidence scores using the trained ML model.
    """
    data = request.get_json()
    if not data or 'text' not in data:
        return jsonify({'error': 'Missing "text" field in request body.'}), 400

    text = data['text'].strip()
    if len(text) < 15:
        return jsonify({'error': 'Please provide a longer text for accurate analysis (at least 15 characters).'}), 400

    try:
        result = predict(text)
        return jsonify(result), 200
    except Exception as e:
        return jsonify({'error': f'Prediction failed: {str(e)}'}), 500


@app.route('/api/train', methods=['POST'])
def train():
    """
    Re-trains the ML model on the built-in dataset.
    """
    try:
        metadata = train_model()
        return jsonify({'message': 'Model retrained successfully.', 'metadata': metadata}), 200
    except Exception as e:
        return jsonify({'error': f'Training failed: {str(e)}'}), 500


@app.route('/api/model/stats', methods=['GET'])
def model_stats():
    """
    Returns the performance metrics of the current trained model.
    """
    try:
        metadata = get_metadata()
        return jsonify(metadata), 200
    except Exception as e:
        return jsonify({'error': f'Could not load model stats: {str(e)}'}), 500


if __name__ == '__main__':
    print("[INFO] Starting Fake News Detector API server...")
    # Pre-train the model on startup
    from model import load_model
    load_model()
    app.run(debug=True, port=5000, host='0.0.0.0')
