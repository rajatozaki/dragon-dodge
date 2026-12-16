// A pentatonic scale keeps overlapping pickups and fanfares in harmony.
const C = 262, D = 294, E = 330, G = 392, A = 440;

// Each note is [onset in seconds, Hz, duration, level, optional glide to Hz].
const tunes = {
    tap: [[0, 620, 0.09, 0.55, G]],
    change: [[0, E, 0.13, 0.6, 2 * C], [0.065, 2 * G, 0.19, 0.5]],
    start: [
        [0, C, 0.24, 0.65], [0.09, E, 0.24, 0.65], [0.18, G, 0.25, 0.65],
        [0.32, 2 * C, 0.5, 0.7], [0.34, 2 * E, 0.44, 0.4]
    ],
    star: [[0, 2 * G, 0.18, 0.48], [0.066, 4 * C, 0.31, 0.4]],
    bump: [[0, D, 0.22, 0.85, G / 2], [0.105, C / 2, 0.25, 0.65, C]],
    pause: [[0, G, 0.18, 0.55], [0.09, C, 0.26, 0.6]],
    resume: [[0, C, 0.18, 0.6], [0.09, G, 0.26, 0.55]],
    milestone: [
        [0, G, 0.22, 0.54], [0.075, 2 * C, 0.25, 0.58],
        [0.15, 2 * E, 0.28, 0.5], [0.225, 2 * G, 0.38, 0.4]
    ],
    end: [
        [0, G, 0.32, 0.65], [0.16, E, 0.27, 0.6], [0.3, D, 0.28, 0.55],
        [0.5, C, 0.65, 0.7], [0.53, G, 0.6, 0.35]
    ],
    best: [
        [0, C, 0.36, 0.62], [0.105, G, 0.28, 0.58], [0.21, 2 * C, 0.28, 0.55],
        [0.4, A, 0.28, 0.55], [0.5, 2 * C, 0.28, 0.55], [0.6, 2 * E, 0.3, 0.54],
        [0.78, 2 * C, 0.73, 0.6], [0.8, 2 * G, 0.7, 0.5], [0.86, 4 * C, 0.62, 0.28]
    ]
};

export function createSound() {
    let context, master;
    let enabled = true;
    const active = new Set();

    // Call from a key or pointer gesture, including after returning to Safari.
    function unlock() {
        if (!enabled) return;
        const Audio = globalThis.AudioContext || globalThis.webkitAudioContext;
        if (!Audio) return;
        try {
            if (!context || context.state === 'closed') {
                context = new Audio();
                master = context.createGain();
                master.gain.value = 0.16;
                master.connect(context.destination);
            }
            if (context.state !== 'running') context.resume().catch(() => {});
        } catch {
            // Audio can be blocked by the browser. Keep the game playable.
            context = null;
        }
    }

    function setEnabled(value) {
        enabled = Boolean(value);
        if (!context || context.state === 'closed') return;
        const now = context.currentTime;
        master.gain.setTargetAtTime(enabled ? 0.16 : 0, now, 0.005);
        if (!enabled) {
            // Cancel upcoming notes as well so unmuting never replays a fanfare.
            for (const voice of active) voice.stop(now + 0.03);
            active.clear();
        }
    }

    function play(name) {
        if (!enabled || !Array.isArray(tunes[name])) return;
        unlock();
        if (!context) return;
        const now = context.currentTime;
        for (const [delay, hz, length, level, glide] of tunes[name]) {
            const start = now + delay;
            const end = start + length;
            const voice = context.createOscillator();
            const envelope = context.createGain();
            voice.type = hz < 500 ? 'triangle' : 'sine';
            voice.frequency.setValueAtTime(hz, start);
            if (glide) voice.frequency.exponentialRampToValueAtTime(glide, start + length * 0.65);
            envelope.gain.setValueAtTime(0, start);
            envelope.gain.linearRampToValueAtTime(level, start + 0.009);
            envelope.gain.exponentialRampToValueAtTime(0.001, end);
            voice.connect(envelope);
            envelope.connect(master);
            active.add(voice);
            voice.onended = () => active.delete(voice);
            voice.start(start);
            voice.stop(end);
        }
    }

    return { unlock, setEnabled, play };
}
