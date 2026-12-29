import type { PetPose, PetState, StateContext } from "../types.ts";
import { createDefaultPose } from "./basePose.ts";

/**
 * Window-Edge Sitting ("Perch") State:
 * Mintu sits happily on the top titlebar edge of an active desktop window,
 * gently dangling its feet, swaying its tail, and looking curiously around.
 */
export class PerchState implements PetState {
  name = "perch";
  private startTime = 0;

  enter(timeSec: number): void {
    this.startTime = timeSec;
  }

  update(timeSec: number, _dtSec: number, context: StateContext): PetPose {
    const t = timeSec - this.startTime;
    const pose = createDefaultPose();

    // Settled sitting squash
    pose.bodyOffsetY = 9 + Math.sin(t * 2.4) * 1.4;
    pose.bodyScaleY = 0.94;
    pose.bodyScaleX = 1.04;
    pose.bellyOffsetY = 6;

    // Head looks gently toward cursor or tilts curiously
    const lookX = Math.max(-1, Math.min(1, context.cursorNormX));
    const lookY = Math.max(-1, Math.min(1, context.cursorNormY));
    pose.pupilOffsetX = lookX;
    pose.pupilOffsetY = lookY;
    pose.headTilt = Math.sin(t * 1.3) * 4 + lookX * 5;

    // Cozy rested arms
    pose.leftArmRotate = -18 + Math.sin(t * 2.4) * 3;
    pose.rightArmRotate = 18 - Math.sin(t * 2.4) * 3;
    pose.leftArmOffsetY = 4;
    pose.rightArmOffsetY = 4;

    // Playful dangling feet swinging alternately off the window edge
    pose.leftFootOffsetY = 5 + Math.sin(t * 4.2) * 4.5;
    pose.rightFootOffsetY = 5 + Math.sin(t * 4.2 + Math.PI) * 4.5;
    pose.leftFootOffsetX = -1;
    pose.rightFootOffsetX = 1;

    // Content ear & tail sway
    pose.leftEarRotate = -Math.sin(t * 2.2) * 4;
    pose.rightEarRotate = Math.sin(t * 2.2) * 4;
    pose.tailRotate = Math.sin(t * 3.1) * 14;

    pose.shadowScale = 0.85;
    pose.shadowOpacity = 0.35;
    return pose;
  }

  exit(): void {}
}
