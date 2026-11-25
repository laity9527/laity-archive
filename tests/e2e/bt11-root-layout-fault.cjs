const originalTrim = String.prototype.trim;

String.prototype.trim = function trimFault() {
  if (String(this) === "BT11_ROOT_LAYOUT_RENDER_FAULT") {
    throw new Error("BT11_ROOT_LAYOUT_RENDER_FAULT");
  }
  return originalTrim.call(this);
};
