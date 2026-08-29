// Load the same validated scene JSON used by the JavaScript client from your
// shared application model or bundled asset. MediaStreamTrack objects stay out
// of the JSON. The authenticated MediaSFU server resolves each logical source
// ID from its own room and recording state.
Map<String, dynamic> createRecordingConfig(
  Map<String, dynamic> validatedScene,
) => {
  'enabled': true,
  'scene': validatedScene,
};

class SceneEventEmitter {
  SceneEventEmitter(this.send, {this.namespace = 'flutter-scene'});

  final Future<Object?> Function(Map<String, dynamic>) send;
  final String namespace;
  int _nextSequence = 1;
  Map<String, dynamic>? _pending;

  Future<Object?> emit(List<Map<String, dynamic>> mutations) async {
    if (_pending != null) {
      throw StateError('Retry the pending event before emitting another event.');
    }
    _pending = {
      'sequence': _nextSequence,
      'idempotencyKey': '$namespace-${_nextSequence.toString().padLeft(6, '0')}',
      'clientAtMs': DateTime.now().millisecondsSinceEpoch,
      'mutations': mutations,
    };
    return retryPending();
  }

  Future<Object?> retryPending() async {
    final event = _pending;
    if (event == null) return null;
    final accepted = await send(Map<String, dynamic>.from(event));
    _nextSequence += 1;
    _pending = null;
    return accepted;
  }
}
