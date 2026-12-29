import type { PetPose, PetState, StateContext } from "../types.ts";
import { createDefaultPose } from "./basePose.ts";
import { isMacOS } from "../../core/PlatformHelper.ts";

export class TypingState implements PetState {
  name = "typing";
  private startTime = 0;
  private isMac = false;

  enter(timeSec: number): void {
    this.startTime = timeSec;
    this.isMac = isMacOS();
  }

  update(timeSec: number, _dtSec: number, _context: StateContext): PetPose {
    const t = timeSec - this.startTime;
    const pose = createDefaultPose();

    // Pet sits down comfortably in front of mini laptop
    pose.bodyScaleX = 1.05;
    pose.bodyScaleY = 0.95;
    pose.bodyOffsetY = 5;
    pose.bellyScaleX = 1.04;
    pose.bellyOffsetY = 4;

    // Head tilted slightly forward focused on the laptop screen
    pose.headTilt = Math.sin(t * 8) * 1.5;
    pose.headOffsetY = 3;

    // Focused, happy working face looking down
    pose.eyeType = "happy";
    pose.mouthType = "smile";
    pose.pupilOffsetY = 0.5;

    // Ears twitching slightly with rhythm of typing
    pose.leftEarRotate = -4 + Math.sin(t * 12) * 5;
    pose.rightEarRotate = 4 - Math.sin(t * 12) * 5;

    // Arms tapping keyboard keys rapidly up and down (alternating 24Hz cycle)
    const leftTap = Math.sin(t * 24);
    const rightTap = Math.cos(t * 24);
    pose.leftArmOffsetY = 2 + leftTap * 6;
    pose.rightArmOffsetY = 2 - rightTap * 6;
    pose.leftArmRotate = -24 + leftTap * 16;
    pose.rightArmRotate = 24 - rightTap * 16;

    // Feet resting flat on ground
    pose.leftFootOffsetY = 2;
    pose.rightFootOffsetY = 2;

    // Tail gently swishing with concentration
    pose.tailRotate = Math.sin(t * 6) * 14;

    // Equips the OS-specific mini laptop directly in front of Mintu!
    pose.typingLaptop = this.isMac ? "macos" : "windows";
    pose.accessory = this.isMac ? "laptop_macos" : "laptop_windows";

    return pose;
  }

  exit(): void {}
}
