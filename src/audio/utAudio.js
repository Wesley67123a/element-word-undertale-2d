// Undertale Audio Engine — authentic SFX, BGM, NPC voices, and Web Speech pronunciation

const SFX_PATHS = {
  pull: './assets/undertale/sfx/mus_sfx_sparkles.wav',
  collect: './assets/undertale/sfx/snd_select.wav',
  unlock: './assets/undertale/sfx/snd_power.wav',
  star: './assets/undertale/sfx/mus_sfx_star.wav',
  error: './assets/undertale/sfx/snd_hurt1.wav',
  fail: './assets/undertale/sfx/snd_break1.wav',
  undo: './assets/undertale/sfx/snd_squeak.wav',
  heal: './assets/undertale/sfx/snd_heal_c.wav',
  save: './assets/undertale/sfx/snd_bell.wav',
  yeah: './assets/undertale/sfx/snd_yeah.wav',
  voice_toriel: './assets/undertale/sfx/snd_txttor.wav',
  voice_papyrus: './assets/undertale/sfx/snd_txtpap.wav',
  voice_sans: './assets/undertale/sfx/snd_txtsans.wav',
  voice_default: './assets/undertale/sfx/snd_txt1.wav',
};

export const BGM_TRACKS = [
  { id: 'ruins', label: 'Ruins', src: './assets/undertale/bgm/ruins.mp3' },
  { id: 'snowy', label: 'Snowdin', src: './assets/undertale/bgm/snowy.mp3' },
  { id: 'hopes', label: 'Hopes & Dreams', src: './assets/undertale/bgm/hopes.mp3' },
  { id: 'sans', label: 'sans.', src: './assets/undertale/bgm/sans.mp3' },
  { id: 'dogsong', label: 'Dogsong', src: './assets/undertale/bgm/dogsong.mp3' },
  { id: 'heartache', label: 'Heartache', src: './assets/undertale/bgm/heartache.mp3' },
];

export class UtAudioEngine {
  constructor() {
    this.muted = false;
    this.initialized = false;
    this.bgmAudio = null;
    this.currentBgmId = 'ruins';
    this.sfxCache = new Map();
    this.lastVoiceTime = 0;
  }

  init() {
    if (this.initialized) return;
    this.initialized = true;
    for (const [key, src] of Object.entries(SFX_PATHS)) {
      const audio = new Audio(src);
      audio.preload = 'auto';
      this.sfxCache.set(key, audio);
    }
    this.playBgm(this.currentBgmId);
  }

  playSfx(name, volume = 0.65) {
    if (this.muted) return;
    const src = SFX_PATHS[name];
    if (!src) return;
    try {
      const base = this.sfxCache.get(name);
      const node = base ? base.cloneNode() : new Audio(src);
      node.volume = volume;
      node.play().catch(() => {});
    } catch {
      // Ignore autoplay errors before user gesture
    }
  }

  playUnlockSequence() {
    this.playSfx('unlock', 0.7);
    setTimeout(() => this.playSfx('star', 0.65), 180);
  }

  playVoice(npc = 'toriel') {
    if (this.muted) return;
    const now = performance.now();
    if (now - this.lastVoiceTime < 65) return;
    this.lastVoiceTime = now;
    const key =
      npc === 'toriel'
        ? 'voice_toriel'
        : npc === 'papyrus'
        ? 'voice_papyrus'
        : npc === 'sans'
        ? 'voice_sans'
        : 'voice_default';
    this.playSfx(key, 0.35);
  }

  playBgm(trackId) {
    const track = BGM_TRACKS.find((t) => t.id === trackId) || BGM_TRACKS[0];
    if (this.currentBgmId === track.id && this.bgmAudio && !this.bgmAudio.paused) {
      return;
    }
    this.currentBgmId = track.id;
    if (this.bgmAudio) {
      this.bgmAudio.pause();
      this.bgmAudio = null;
    }
    if (!this.initialized) return;
    const audio = new Audio(track.src);
    audio.loop = true;
    audio.volume = this.muted ? 0 : 0.32;
    audio.play().catch(() => {});
    this.bgmAudio = audio;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.bgmAudio) {
      this.bgmAudio.volume = this.muted ? 0 : 0.32;
      if (!this.muted && this.bgmAudio.paused) {
        this.bgmAudio.play().catch(() => {});
      }
    }
    return this.muted;
  }

  speakWord(word) {
    if (this.muted || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(word.toLowerCase());
      utter.lang = 'en-US';
      utter.rate = 0.85;
      utter.pitch = 1.05;
      window.speechSynthesis.speak(utter);
    } catch {
      // Ignore speech synthesis errors
    }
  }
}
