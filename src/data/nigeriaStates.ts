export interface NigeriaStateInfo {
  code: string;
  name: string;
  capital: string;
  zone:
    | 'North West'
    | 'North East'
    | 'North Central'
    | 'South West'
    | 'South East'
    | 'South South';
  lat: number;
  lng: number;
  // Clean approximate polygon coordinates in a 0..760 x 0..620 SVG map space
  cx: number;
  cy: number;
  path: string;
}

// Hand-crafted clean geometric Nigeria state map covering all 36 states + FCT
// Positioned faithfully relative to real Nigerian geography (viewBox="0 0 760 620")
export const NIGERIA_STATES: NigeriaStateInfo[] = [
  // North West
  { code: 'SO', name: 'Sokoto', capital: 'Sokoto', zone: 'North West', lat: 13.06, lng: 5.24, cx: 196, cy: 70, path: 'M140,42 L248,30 L268,78 L215,108 L155,95 L132,70 Z' },
  { code: 'KE', name: 'Kebbi', capital: 'Birnin Kebbi', zone: 'North West', lat: 12.45, lng: 4.20, cx: 120, cy: 135, path: 'M72,96 L132,70 L155,95 L182,126 L165,198 L108,186 L68,145 Z' },
  { code: 'ZA', name: 'Zamfara', capital: 'Gusau', zone: 'North West', lat: 12.17, lng: 6.66, cx: 235, cy: 130, path: 'M155,95 L215,108 L268,78 L295,105 L278,162 L212,175 L182,126 Z' },
  { code: 'KT', name: 'Katsina', capital: 'Katsina', zone: 'North West', lat: 12.99, lng: 7.60, cx: 330, cy: 96, path: 'M268,78 L332,48 L392,66 L385,126 L330,145 L295,105 Z' },
  { code: 'KN', name: 'Kano', capital: 'Kano', zone: 'North West', lat: 12.00, lng: 8.52, cx: 392, cy: 148, path: 'M330,145 L385,126 L432,120 L446,172 L392,196 L354,182 Z' },
  { code: 'JI', name: 'Jigawa', capital: 'Dutse', zone: 'North West', lat: 12.23, lng: 9.56, cx: 462, cy: 112, path: 'M392,66 L478,60 L515,108 L490,152 L446,172 L432,120 L385,126 Z' },
  { code: 'KD', name: 'Kaduna', capital: 'Kaduna', zone: 'North West', lat: 10.52, lng: 7.44, cx: 326, cy: 215, path: 'M278,162 L330,145 L354,182 L392,196 L378,266 L325,274 L276,252 L262,202 Z' },

  // North East
  { code: 'YO', name: 'Yobe', capital: 'Damaturu', zone: 'North East', lat: 12.29, lng: 11.44, cx: 556, cy: 106, path: 'M478,60 L592,50 L628,118 L576,158 L515,152 L515,108 Z' },
  { code: 'BO', name: 'Borno', capital: 'Maiduguri', zone: 'North East', lat: 11.83, lng: 13.15, cx: 654, cy: 138, path: 'M592,50 L688,42 L724,132 L688,236 L632,240 L608,188 L576,158 L628,118 Z' },
  { code: 'BA', name: 'Bauchi', capital: 'Bauchi', zone: 'North East', lat: 10.31, lng: 9.84, cx: 472, cy: 205, path: 'M446,172 L490,152 L515,152 L526,204 L512,262 L444,258 L414,226 L392,196 Z' },
  { code: 'GO', name: 'Gombe', capital: 'Gombe', zone: 'North East', lat: 10.29, lng: 11.17, cx: 548, cy: 214, path: 'M515,152 L576,158 L608,188 L588,256 L512,262 L526,204 Z' },
  { code: 'AD', name: 'Adamawa', capital: 'Yola', zone: 'North East', lat: 9.33, lng: 12.40, cx: 626, cy: 286, path: 'M588,256 L608,188 L632,240 L688,236 L658,342 L612,374 L582,320 Z' },
  { code: 'TA', name: 'Taraba', capital: 'Jalingo', zone: 'North East', lat: 7.99, lng: 10.77, cx: 556, cy: 368, path: 'M512,262 L588,256 L582,320 L612,374 L568,452 L510,432 L492,356 L502,302 Z' },

  // North Central
  { code: 'NI', name: 'Niger', capital: 'Minna', zone: 'North Central', lat: 9.93, lng: 5.59, cx: 215, cy: 256, path: 'M165,198 L182,126 L212,175 L278,162 L262,202 L276,252 L292,298 L244,328 L175,312 L134,274 L145,222 Z' },
  { code: 'KW', name: 'Kwara', capital: 'Ilorin', zone: 'North Central', lat: 8.97, lng: 4.39, cx: 146, cy: 342, path: 'M88,308 L134,274 L175,312 L244,328 L228,376 L158,386 L96,368 Z' },
  { code: 'FC', name: 'FCT Abuja', capital: 'Abuja', zone: 'North Central', lat: 9.08, lng: 7.40, cx: 318, cy: 304, path: 'M292,298 L325,274 L350,282 L352,322 L318,332 L292,318 Z' },
  { code: 'PL', name: 'Plateau', capital: 'Jos', zone: 'North Central', lat: 9.22, lng: 9.52, cx: 432, cy: 294, path: 'M378,266 L392,196 L414,226 L444,258 L512,262 L502,302 L442,328 L392,312 Z' },
  { code: 'NA', name: 'Nasarawa', capital: 'Lafia', zone: 'North Central', lat: 8.54, lng: 8.20, cx: 388, cy: 344, path: 'M350,282 L378,266 L392,312 L442,328 L434,376 L354,378 L318,332 L352,322 Z' },
  { code: 'KG', name: 'Kogi', capital: 'Lokoja', zone: 'North Central', lat: 7.73, lng: 6.69, cx: 298, cy: 386, path: 'M244,328 L292,298 L292,318 L318,332 L354,378 L342,430 L278,434 L250,398 L228,376 Z' },
  { code: 'BE', name: 'Benue', capital: 'Makurdi', zone: 'North Central', lat: 7.34, lng: 8.74, cx: 432, cy: 404, path: 'M354,378 L434,376 L442,328 L502,302 L492,356 L510,432 L428,448 L372,438 L342,430 Z' },

  // South West
  { code: 'OY', name: 'Oyo', capital: 'Ibadan', zone: 'South West', lat: 8.12, lng: 3.42, cx: 112, cy: 406, path: 'M56,374 L96,368 L158,386 L154,446 L94,458 L54,424 Z' },
  { code: 'OS', name: 'Osun', capital: 'Osogbo', zone: 'South West', lat: 7.56, lng: 4.52, cx: 174, cy: 426, path: 'M158,386 L202,382 L206,442 L154,446 Z' },
  { code: 'EK', name: 'Ekiti', capital: 'Ado-Ekiti', zone: 'South West', lat: 7.72, lng: 5.31, cx: 222, cy: 408, path: 'M202,382 L228,376 L250,398 L238,432 L206,442 Z' },
  { code: 'OG', name: 'Ogun', capital: 'Abeokuta', zone: 'South West', lat: 7.16, lng: 3.35, cx: 102, cy: 472, path: 'M52,456 L94,458 L154,446 L168,484 L126,502 L58,486 Z' },
  { code: 'LA', name: 'Lagos', capital: 'Ikeja', zone: 'South West', lat: 6.52, lng: 3.38, cx: 92, cy: 506, path: 'M54,488 L126,502 L138,518 L60,516 Z' },
  { code: 'ON', name: 'Ondo', capital: 'Akure', zone: 'South West', lat: 7.25, lng: 5.20, cx: 204, cy: 478, path: 'M154,446 L206,442 L238,432 L248,476 L218,524 L168,518 L168,484 Z' },

  // South South
  { code: 'ED', name: 'Edo', capital: 'Benin City', zone: 'South South', lat: 6.63, lng: 5.93, cx: 268, cy: 474, path: 'M238,432 L250,398 L278,434 L318,452 L308,504 L248,512 L248,476 Z' },
  { code: 'DE', name: 'Delta', capital: 'Asaba', zone: 'South South', lat: 5.70, lng: 5.93, cx: 266, cy: 532, path: 'M218,524 L248,512 L308,504 L318,538 L278,568 L228,554 Z' },
  { code: 'BY', name: 'Bayelsa', capital: 'Yenagoa', zone: 'South South', lat: 4.77, lng: 6.07, cx: 274, cy: 576, path: 'M236,560 L278,568 L302,576 L288,602 L242,594 Z' },
  { code: 'RI', name: 'Rivers', capital: 'Port Harcourt', zone: 'South South', lat: 4.82, lng: 7.05, cx: 332, cy: 562, path: 'M302,576 L318,538 L354,536 L364,578 L328,598 L288,602 Z' },
  { code: 'AK', name: 'Akwa Ibom', capital: 'Uyo', zone: 'South South', lat: 4.90, lng: 7.85, cx: 382, cy: 558, path: 'M354,536 L388,528 L404,558 L392,588 L364,578 Z' },
  { code: 'CR', name: 'Cross River', capital: 'Calabar', zone: 'South South', lat: 5.87, lng: 8.59, cx: 434, cy: 510, path: 'M404,458 L428,448 L478,446 L464,524 L424,576 L392,588 L404,558 L408,504 Z' },

  // South East
  { code: 'EN', name: 'Enugu', capital: 'Enugu', zone: 'South East', lat: 6.46, lng: 7.55, cx: 360, cy: 454, path: 'M342,430 L372,438 L384,478 L344,484 L328,452 Z' },
  { code: 'AN', name: 'Anambra', capital: 'Awka', zone: 'South East', lat: 6.22, lng: 6.94, cx: 326, cy: 492, path: 'M318,452 L328,452 L344,484 L344,512 L308,504 Z' },
  { code: 'EB', name: 'Ebonyi', capital: 'Abakaliki', zone: 'South East', lat: 6.26, lng: 8.01, cx: 394, cy: 468, path: 'M372,438 L404,458 L408,504 L384,492 L384,478 Z' },
  { code: 'IM', name: 'Imo', capital: 'Owerri', zone: 'South East', lat: 5.57, lng: 7.06, cx: 342, cy: 522, path: 'M318,506 L344,512 L364,506 L354,536 L318,538 Z' },
  { code: 'AB', name: 'Abia', capital: 'Umuahia', zone: 'South East', lat: 5.45, lng: 7.52, cx: 374, cy: 516, path: 'M364,506 L384,492 L408,504 L388,528 L354,536 Z' },
];

export const STATE_BY_CODE: Record<string, NigeriaStateInfo> = Object.fromEntries(
  NIGERIA_STATES.map((s) => [s.code, s]),
);
