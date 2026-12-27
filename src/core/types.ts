export type Lang = 'vi' | 'en';
export type Vehicle = 'motor_scooter' | 'auto' | 'bicycle' | 'pedestrian';
export type ArrowStyle = 'unicode' | 'ascii';

export interface LatLon {
  lat: number;
  lon: number;
}

export interface Fix extends LatLon {
  /** horizontal accuracy in metres */
  accuracy?: number | null;
  /** course over ground, degrees; negative or null when unknown */
  heading?: number | null;
  timestamp: number;
}

export interface Maneuver {
  /** Valhalla maneuver type */
  type: number;
  street: string;
  beginIndex: number;
  roundaboutExit?: number;
}

export interface Route {
  points: LatLon[];
  maneuvers: Maneuver[];
  lengthM: number;
  timeS: number;
}
