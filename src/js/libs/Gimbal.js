// Gimbal.js
// =========
// Transforms accelerometer alpha, beta, gamma information,
// then returns readable angles via yaw, pitch & roll
// yaw: y-axis rotations
// pitch: x-axis rotations
// roll: z-axis rotations
import { Quaternion, Vector3, Object3D, Euler } from 'three'
export default class Gimbal {
  constructor() {
      this.quaternion = new Quaternion();
      this.quatOrigin = new Quaternion();
      this.axisUp = new Vector3(0, 1, 0);
      this.axisFwd = new Vector3(0, 0, 1);
      this.vectorUp = new Vector3();
      this.vectorFwd = new Vector3();
      this.sensorRotations = new Object3D();
      this.data = {
          alpha : 0,
          beta : 0,
          gamma : 0,
          orientation : window.orientation ? window.orientation : 0
      };

      this.needsUpdate = false;
      this.recalRequested = false;

      this.RAD = Math.PI / 180;
      this.DEG = 180 / Math.PI;

      this.eulerOrigin = new Euler();

      if (typeof window.orientation !== "undefined") {
          this.eulerOrigin.set(
              90 * this.RAD, 
              180 * this.RAD, 
              (180 + window.orientation) * this.RAD
          );
      }

      this.bindMethods()
  }

  bindMethods() {
    this.update = this.update.bind(this)
    this.performRecalibration = this.performRecalibration.bind(this)
  }

  ////////////////////////////////////// PRIVATE METHODS //////////////////////////////////////
  // Recalibrates axes to be oriented to current this.data rotations
  performRecalibration() {
      this.sensorRotations.setRotationFromEuler(this.eulerOrigin);

      // Apply gyroscope rotations
      this.sensorRotations.rotateZ(this.data.alpha * this.RAD);
      this.sensorRotations.rotateX(this.data.beta * this.RAD);
      this.sensorRotations.rotateY(this.data.gamma * this.RAD);
      this.sensorRotations.rotation.z -= this.data.orientation;

      this.quatOrigin.copy(this.sensorRotations.quaternion);
      this.quatOrigin.invert();

      this.recalRequested = false;
  }

  // When switching from portrait <-> landscape
  onDeviceReorientation() {
      this.data.orientation = (window.orientation * this.RAD) || 0;
  }

  // Update data when device detects movement
  // Alpha = z axis [0 ,360]
  // Beta = x axis [-180 , 180]
  // Gamma = y axis [-90 , 90]
  onSensorMove(event) {
      this.data.alpha = event.alpha;
      this.data.beta = event.beta;
      this.data.gamma = event.gamma;
      this.needsUpdate = true;

      if (this.recalRequested) {
          this.performRecalibration();
      }
  }

  // IF Bug ANDROID IOS
  // TODO https://stackoverflow.com/questions/60624644/deviceorientation-compass-android
  // TODO https://stackoverflow.com/questions/51593068/how-do-i-create-a-reliable-compass-for-ios-and-android-in-javascript
  // TODO https://codesandbox.io/p/sandbox/off-axis-projection-efx-ugpfn?file=%2Fnode_modules%2F.store%2Fthree%400.116.0%2Fnode_modules%2Fthree%2Fexamples%2Fjsm%2Fcontrols%2FDeviceOrientationControls.d.ts%3A7%2C2
  // TODO https://www.npmjs.com/package/three/v/0.116.0?activeTab=code


  // (experimental. Currently not in use)
  /*
  recalibrateYPR() {
      this.axisUp.set(0, 1, 0);
      this.axisFwd.set(0, 0, 1);
      this.axisUp.applyQuaternion(this.sensorRotations.quaternion);
      this.axisFwd.applyQuaternion(this.sensorRotations.quaternion);
  }
  */

  ////////////////////////////////////// PUBLIC METHODS  //////////////////////////////////////
  // Enables gimbal
  enable() {
      this.onDeviceReorientation();

      window.addEventListener("deviceorientation", this.onSensorMove.bind(this), false);
      window.addEventListener("orientationchange", this.onDeviceReorientation.bind(this), false);
  }

  // Disables gimbal
  disable() {
      window.removeEventListener("deviceorientation", this.onSensorMove.bind(this), false);
      window.removeEventListener("orientationchange", this.onDeviceReorientation.bind(this), false);
  }

  // Will perform recalibration when this.data is available
  recalibrate() {
      this.recalRequested = true;
  }

  // Called once per frame
  update() {
      // Skips calculations if this.data hasn't changed
      if (this.needsUpdate === false) {
          return;
      }

      // Reset rotation
      this.sensorRotations.setRotationFromEuler(this.eulerOrigin);
      this.sensorRotations.applyQuaternion(this.quatOrigin);

      // Apply gyroscope rotations
      this.sensorRotations.rotateZ(this.data.alpha * this.RAD);
      this.sensorRotations.rotateX(this.data.beta * this.RAD);
      this.sensorRotations.rotateY(this.data.gamma * this.RAD);
      this.sensorRotations.rotation.z -= this.data.orientation;

      // Extract quaternion from object
      this.quaternion.copy(this.sensorRotations.quaternion);
      this.quaternion.invert();

      // Apply quat to axes
      this.vectorUp.copy(this.axisUp);
      this.vectorUp.applyQuaternion(this.quaternion);
      this.vectorFwd.copy(this.axisFwd);
      this.vectorFwd.applyQuaternion(this.quaternion);

      // Yaw is heading east (-) or west (+) rotation around y-axis.
      this.yaw = Math.atan2(this.vectorFwd.x, this.vectorFwd.z);

      // Pitch is pointing above or below (+/-) horizon line
      this.pitch = Math.atan2(this.vectorUp.z, this.vectorUp.y);

      // Roll is left (-) or right (+) rotation around local z-axis
      this.roll = Math.atan2(-this.vectorUp.x, this.vectorUp.y);

      this.needsUpdate = false;
  }
}