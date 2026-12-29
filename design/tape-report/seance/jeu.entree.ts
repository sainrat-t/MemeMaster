/** Ce que la maquette reprend du jeu : le découpage du score, les sons, les particules, la semaine de démonstration.
 *  npx esbuild (depuis app/) : voir fabriquer.sh */
export { ecrirePartition, cumuler } from '../../../app/src/components/rapport/partition';
export { Effets } from '../../../app/src/components/rapport/effets';
export { sound } from '../../../app/src/poc/sound.js';
import demo from '../../../app/src/api/demoTapeReport.json';
export const score = demo.report.lineup_score;
export const club = demo.clubs.clubs[0];
export const record = demo.weeks[1].final_score;
