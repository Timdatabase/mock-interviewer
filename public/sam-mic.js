/* global AudioWorkletProcessor, registerProcessor */
class SamMic extends AudioWorkletProcessor {
  buffer = new Int16Array(640);
  offset = 0;
  process(inputs) {
    const channel = inputs[0]?.[0];
    if (!channel) return true;
    for (const sample of channel) {
      this.buffer[this.offset++] = Math.max(-1, Math.min(1, sample)) * 32767;
      if (this.offset === this.buffer.length) {
        this.port.postMessage(this.buffer);
        this.offset = 0;
      }
    }
    return true;
  }
}
registerProcessor("sam-mic", SamMic);
