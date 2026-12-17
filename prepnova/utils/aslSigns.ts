import * as fp from "fingerpose";

// 1. Define HELLO (All fingers extended, palm forward)
const helloSign = new fp.GestureDescription('HELLO');
[fp.Finger.Thumb, fp.Finger.Index, fp.Finger.Middle, fp.Finger.Ring, fp.Finger.Pinky].forEach((finger) => {
    helloSign.addCurl(finger, fp.FingerCurl.NoCurl, 1.0);
});

// 2. Define OK (Index & Thumb touching, others up)
const okSign = new fp.GestureDescription('OK');
okSign.addCurl(fp.Finger.Thumb, fp.FingerCurl.NoCurl, 1.0);
okSign.addCurl(fp.Finger.Index, fp.FingerCurl.HalfCurl, 1.0); // The "O" shape
[fp.Finger.Middle, fp.Finger.Ring, fp.Finger.Pinky].forEach((finger) => {
    okSign.addCurl(finger, fp.FingerCurl.NoCurl, 1.0);
});

// 3. Define WINNER (Index/Middle up, others completely curled inward)
const winnerSign = new fp.GestureDescription('WINNER');
winnerSign.addCurl(fp.Finger.Index, fp.FingerCurl.NoCurl, 1.0);
winnerSign.addCurl(fp.Finger.Middle, fp.FingerCurl.NoCurl, 1.0);
[fp.Finger.Ring, fp.Finger.Pinky, fp.Finger.Thumb].forEach(f => {
  winnerSign.addCurl(f, fp.FingerCurl.FullCurl, 1.0);
});

// 4. Define HACKATHON ("Rock on" metal shape: Index & Pinky straight UP)
const hackathonSign = new fp.GestureDescription('HACKATHON');
hackathonSign.addCurl(fp.Finger.Index, fp.FingerCurl.NoCurl, 1.0);
hackathonSign.addCurl(fp.Finger.Pinky, fp.FingerCurl.NoCurl, 1.0);
[fp.Finger.Middle, fp.Finger.Ring].forEach(f => hackathonSign.addCurl(f, fp.FingerCurl.FullCurl, 1.0));

// 5. Define CODE (Hovering "Claw" / keyboard-typing shape: all 4 fingers half-curled)
const codeSign = new fp.GestureDescription('CODE');
[fp.Finger.Index, fp.Finger.Middle, fp.Finger.Ring, fp.Finger.Pinky].forEach(f => {
  codeSign.addCurl(f, fp.FingerCurl.HalfCurl, 1.0);
});
codeSign.addCurl(fp.Finger.Thumb, fp.FingerCurl.NoCurl, 1.0);

// 6. Define NEXTJS ("L-Shape" bracket: Thumb and Index out, rest curled)
const nextjsSign = new fp.GestureDescription('NEXTJS');
nextjsSign.addCurl(fp.Finger.Thumb, fp.FingerCurl.NoCurl, 1.0);
nextjsSign.addCurl(fp.Finger.Index, fp.FingerCurl.NoCurl, 1.0);
[fp.Finger.Middle, fp.Finger.Ring, fp.Finger.Pinky].forEach(f => {
  nextjsSign.addCurl(f, fp.FingerCurl.FullCurl, 1.0);
});

// 7. Define LOVE (Universal ASL symbol for "I Love You": Thumb, Index, Pinky out)
const loveSign = new fp.GestureDescription('LOVE');
loveSign.addCurl(fp.Finger.Thumb, fp.FingerCurl.NoCurl, 1.0);
loveSign.addCurl(fp.Finger.Index, fp.FingerCurl.NoCurl, 1.0);
loveSign.addCurl(fp.Finger.Pinky, fp.FingerCurl.NoCurl, 1.0);
[fp.Finger.Middle, fp.Finger.Ring].forEach(f => loveSign.addCurl(f, fp.FingerCurl.FullCurl, 1.0));

export const ASL_ESTIMATOR = new fp.GestureEstimator([
  fp.Gestures.ThumbsUpGesture, // Native Thumbs-up
  helloSign,
  okSign,
  winnerSign,
  hackathonSign,
  codeSign,
  nextjsSign,
  loveSign
]);
