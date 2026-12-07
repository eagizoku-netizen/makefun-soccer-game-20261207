// Sound, made here with the Web Audio API and nothing else: a kick thump, the referee's
// whistle, and the crowd's roar on a goal. No audio files, no network. The context is created
// on the first user gesture, so a silent page load stays silent.

export function createAudio() {
  let context = null;
  let master = null;
  let enabled = true;

  function ensure() {
    if (context) return true;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.35;
      master.connect(context.destination);
    } catch {
      return false;
    }
    return true;
  }

  function tone(frequency, duration, type, gainValue, slideTo) {
    if (!ensure() || !enabled) return;
    const now = context.currentTime;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, now);
    if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    gain.gain.setValueAtTime(gainValue, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    oscillator.connect(gain);
    gain.connect(master);
    oscillator.start(now);
    oscillator.stop(now + duration + 0.02);
  }

  function noise(duration, gainValue, filterFrequency) {
    if (!ensure() || !enabled) return;
    const now = context.currentTime;
    const length = Math.floor(context.sampleRate * duration);
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let index = 0; index < length; index += 1) data[index] = Math.random() * 2 - 1;
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFrequency;
    const gain = context.createGain();
    gain.gain.setValueAtTime(gainValue, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(now);
  }

  return {
    /** Call from a user gesture so the browser lets sound start. */
    unlock() {
      if (ensure() && context.state === 'suspended') context.resume().catch(() => {});
    },
    kick() {
      tone(140, 0.09, 'sine', 0.5, 60);
      noise(0.05, 0.15, 900);
    },
    whistle(long) {
      tone(2350, long ? 0.7 : 0.22, 'square', 0.12);
      tone(2480, long ? 0.7 : 0.22, 'square', 0.08);
    },
    goalCheer() {
      noise(1.6, 0.5, 700);
      noise(1.2, 0.3, 1400);
      tone(523, 0.5, 'triangle', 0.15);
      tone(659, 0.5, 'triangle', 0.15);
    },
    toggle() {
      enabled = !enabled;
      return enabled;
    },
  };
}
