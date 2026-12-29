import type { PetPose, PetState, StateContext } from "../types.ts";
import { createDefaultPose } from "./basePose.ts";

export class DanceState implements PetState {
  name = "dance";
  private startTime = 0;

  enter(timeSec: number): void {
    this.startTime = timeSec;
  }

  update(timeSec: number, _dtSec: number, context: StateContext): PetPose {
    const t = timeSec - this.startTime;
    const pose = createDefaultPose();
    const bpm = 120; // 2 beats per second
    const beatFreq = (bpm / 60) * Math.PI;
    const liveAudio = Math.max(0, Math.min(1, context.audioBeatLevel || 0));
    const amp = 0.72 + liveAudio * 0.85;

    // Side-to-side body groove boosted by real WASAPI audio peaks
    const beat = Math.sin(t * beatFreq);
    const bounce = Math.abs(Math.cos(t * beatFreq));

    pose.bodyRotation = beat * 12 * amp;
    pose.bodyOffsetY = -bounce * 5 * amp;
    pose.bodyScaleY = 1.0 + bounce * 0.05 * amp;

    // Alternating waving arms
    pose.leftArmRotate = -70 + beat * 35 * amp;
    pose.rightArmRotate = 70 + beat * 35 * amp;
    pose.leftArmOffsetY = -bounce * 4 * amp;
    pose.rightArmOffsetY = -bounce * 4 * amp;

    // Bass-synced floppy ears & subtle head groove
    pose.headTilt = beat * 6 * amp;
    pose.leftEarRotate = -beat * 24 * amp;
    pose.rightEarRotate = beat * 24 * amp;
    pose.leftEarFold = bounce * 10 * amp;
    pose.rightEarFold = bounce * 10 * amp;

    // Tail wagging to beat
    pose.tailRotate = beat * 24 * amp;

    // Happy smiling face
    pose.eyeType = "happy";
    pose.mouthType = "open";

    // Floating music notes
    pose.accessory = "music-notes";

    return pose;
  }

  exit(): void {}
}
