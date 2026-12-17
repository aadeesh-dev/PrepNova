declare module "fingerpose" {
  export const Finger: {
    Thumb: number;
    Index: number;
    Middle: number;
    Ring: number;
    Pinky: number;
  };

  export const FingerCurl: {
    NoCurl: number;
    HalfCurl: number;
    FullCurl: number;
  };

  export const FingerDirection: {
    VerticalUp: number;
    VerticalDown: number;
    HorizontalLeft: number;
    HorizontalRight: number;
    DiagonalUpRight: number;
    DiagonalUpLeft: number;
    DiagonalDownRight: number;
    DiagonalDownLeft: number;
  };

  export class GestureDescription {
    constructor(name: string);
    addCurl(finger: number, curl: number, confidence: number): void;
    addDirection(finger: number, position: number, confidence: number): void;
  }

  export class GestureEstimator {
    constructor(knownGestures: GestureDescription[]);
    estimate(
      landmarks: number[][],
      confidenceThreshold: number
    ): {
      poseData: unknown[];
      gestures: Array<{ name: string; score: number }>;
    };
  }

  export const Gestures: {
    ThumbsUpGesture: GestureDescription;
    VictoryGesture: GestureDescription;
  };
}
