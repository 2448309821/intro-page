import home from './home.js'; import flight from './flight.js'; import classroom from './classroom.js'; import gate from './gate.js'; import campus from './campus.js'; import sbom from './sbom.js'; import talk from './talk.js';
import teacher from './teacher.js'; import grad from './grad.js'; import lab from './lab.js'; import team from './team.js'; import night from './night.js'; import departure from './departure.js';
export default [home, flight, classroom, gate, campus, sbom, talk, teacher, grad, lab, team, night, departure].map(m => ({ film: m.id, ...m }));
