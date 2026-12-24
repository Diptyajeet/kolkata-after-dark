/**
 * Camera state machine. Positions are worked out elsewhere; this only decides who is in charge.
 * Every move can be interrupted, and every state has a way back to the path.
 */
export type CameraState =
  | { mode: "path" }
  | { mode: "roam" }
  | { mode: "flying"; to: string; from: Home }
  | { mode: "visiting"; id: string; from: Home }
  | { mode: "returning"; to: Home };
export type Home = "path" | "roam";

export type CameraEvent =
  | { type: "VISIT"; id: string }
  | { type: "ARRIVED" }
  | { type: "LEAVE" }
  | { type: "ROAM" }
  | { type: "PATH" }
  | { type: "SCROLL" };

export const initialCamera: CameraState = { mode: "path" };

const homeOf = (s: CameraState): Home =>
  s.mode === "roam" ? "roam" : s.mode === "path" ? "path" : s.mode === "returning" ? s.to : s.from;

export function cameraReducer(s: CameraState, e: CameraEvent): CameraState {
  switch (e.type) {
    case "VISIT":
      if ((s.mode === "flying" && s.to === e.id) || (s.mode === "visiting" && s.id === e.id)) return s;
      return { mode: "flying", to: e.id, from: homeOf(s) };
    case "ARRIVED":
      if (s.mode === "flying") return { mode: "visiting", id: s.to, from: s.from };
      if (s.mode === "returning") return { mode: s.to };
      return s;
    case "LEAVE":
      return s.mode === "flying" || s.mode === "visiting" ? { mode: "returning", to: s.from } : s;
    case "ROAM":
      return s.mode === "roam" || (s.mode === "returning" && s.to === "roam") ? s : { mode: "roam" };
    case "PATH":
      return s.mode === "path" || (s.mode === "returning" && s.to === "path") ? s : { mode: "returning", to: "path" };
    case "SCROLL":
      // Scrolling belongs to the path. During a visit the page being scrolled is the memory, not the city.
      return s.mode === "returning" && s.to === "path" ? { mode: "path" } : s;
  }
}
