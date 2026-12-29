// Written by tools/make_audio.py: the length of the music, and where each sound sits in its file, as [start, length] in seconds.
export const PAD = 0.2, LENGTH = 96;
export const CLIPS = {
  road: { file: 'mumbai', at: [[0.25,26.0],[26.5,30.0]] },
  car: { file: 'mumbai', at: [[56.75,9.0],[66.0,8.0],[74.25,10.0]] },
  train: { file: 'us', at: [[0.25,18.0],[18.5,20.0]] },
  siren: { file: 'us', at: [[38.75,15.0],[54.0,17.0]] },
  meow: { file: 'cat', at: [[0.14,0.62],[0.9,0.74],[1.78,1.42],[3.34,1.05],[4.53,1.36],[6.03,0.68],[6.85,0.92]] },
};
