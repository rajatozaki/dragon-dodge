// The same course simulation drives every screen size. Lanes run from -1 to 1.
export function createFlight(random = Math.random) {
  const flight = {distance:0, lives:3, stars:0, x:0, target:0, rows:[], steer, step};
  const lanes = [-1,0,1];
  let nextGate = 0, route = 0, lastHit = -Infinity;

  function addGate(z) {
    const n = nextGate++;
    const paths = lanes.filter(lane => Math.abs(lane-route) === 1);
    // The first three stars teach straight flight. After that, an adjacent
    // lane always leads through the next gate, even as speed builds up.
    const previous = route;
    route = n === 0 ? 0 : paths[Math.floor(random()*paths.length)];
    const blocked = n === 0 ? [-1] : [previous];
    if (n >= 5 && random() < .45) blocked.push(lanes.find(l => l !== route && l !== previous));
    const row = (at,star,obstacles=[]) => ({z:at, star, blocked:obstacles});
    flight.rows.push(row(z-10,n ? null : 0),row(z-5,route),row(z,route,blocked));
  }
  for(let z=15; z<=90; z+=15) addGate(z);

  function steer(direction) {
    if (flight.lives) flight.target = Math.max(-1,Math.min(1,flight.target+direction));
  }

  function step(dt) {
    const f = flight, events = [];
    if(!f.lives) return events;
    const before = f.distance;
    const travel = dt*Math.min(18,8.4+before*.016);
    f.distance+=travel;
    if (Math.floor(before/100)!==Math.floor(f.distance/100)) events.push('milestone');
    f.x += (f.target-f.x)*(1-Math.exp(-12*dt));
    for(const row of f.rows) {
      row.z-=travel;
      if(row.z>0 || row.passed) continue;
      row.passed=true;
      if(row.star!==null && Math.abs(f.x-row.star)<.54){
        row.star=null;
        f.stars++;
        events.push('star');
      }else if(f.distance-lastHit>9 && row.blocked.some(l=>Math.abs(f.x-l)<.42)){
        lastHit=f.distance;
        f.lives--;
        events.push('bump');
        if(!f.lives) events.push('end');
      }
    }
    if(f.rows[2].z < -10){
      f.rows.splice(0,3);
      addGate(f.rows.at(-1).z+15);
    }
    return events;
  }
  return flight;
}
