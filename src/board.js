export const isPiece = value => typeof value === 'string' && /^[A-F]$/.test(value);

export function createBoards(layouts) {
  return layouts.map(layout => ({
    ...layout,
    x: layout.x ?? 0,
    y: layout.y ?? 0,
    width: layout.rows[0].length,
    height: layout.rows.length,
    cells: layout.rows.map(row => [...row]),
    feedOffset: 0,
  }));
}

export function sameCell(a, b) {
  return a.x === b.x && a.y === b.y;
}

export function pieceAt(boards, x, y) {
  return boards.findIndex(board => isPiece(board.cells[y - board.y]?.[x - board.x]));
}

export function cloneCells(boards) {
  return boards.map(board => board.cells.map(row => row.slice()));
}

export function swap(cells,from,to,board) {
  const fromRow = cells[from.y-board.y];
  const toRow = cells[to.y-board.y];
  const ax = from.x-board.x;
  const bx = to.x-board.x;
  [fromRow[ax], toRow[bx]] = [toRow[bx], fromRow[ax]];
}

export function clearGroups(cells) {
  const visited = new Set();
  const cleared = [];
  for (let y = 0; y < cells.length; y++) {
    for (let x = 0; x < cells[y].length; x++) {
      const value = cells[y][x];
      const key = y * cells[0].length + x;
      if (!isPiece(value) || visited.has(key)) continue;
      visited.add(key);
      const group = [{ x, y, value }];
      for (const cell of group) {
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = cell.x + dx;
          const ny = cell.y + dy;
          const neighborKey = ny * cells[0].length + nx;
          if (cells[ny]?.[nx] !== value || visited.has(neighborKey)) continue;
          visited.add(neighborKey);
          group.push({ x: nx, y: ny, value });
        }
      }
      if (group.length >= 3) cleared.push(...group);
    }
  }
  return cleared;
}

export function refill(board) {
  const falls=[];
  const regionAt = (x, y) => {
    if (!isPiece(board.rows[y]?.[x])) return null;
    return board.regions ? board.regions[y]?.[x] ?? null : board.feed ? 'all' : null;
  };
  for (let x = 0; x < board.width; x++) {
    for (let bottom = board.height - 1; bottom >= 0; bottom--) {
      const region = regionAt(x, bottom);
      if (region === null) continue;
      let top = bottom;
      while (top > 0 && regionAt(x, top - 1) === region) top--;
      let write = bottom;
      for (let y = bottom; y >= top; y--) {
        const value = board.cells[y][x];
        if (isPiece(value)) {
          if(write!==y) falls.push({x,y:write,from:y,top});
          board.cells[write--][x] = value;
        }
      }
      let source=top-1;
      while (write >= top) {
        falls.push({x,y:write,from:source--,top});
        board.cells[write--][x] = board.feed[board.feedOffset % board.feed.length];
        board.feedOffset++;
      }
      bottom = top;
    }
  }
  return falls;
}

export function hasAdjacentPair(board) {
  return board.cells.some((row, y) => row.some((value, x) => isPiece(value) &&
    (isPiece(row[x + 1]) || [-1, 0, 1].some(dx => isPiece(board.cells[y + 1]?.[x + dx])))));
}

export function hasWaterPath(cells, inlet, outlet) {
  const queue = [inlet];
  const key = ({ x, y }) => y * cells[0].length + x;
  const visited = new Set([key(inlet)]);
  for (const point of queue) {
    if (sameCell(point, outlet)) return true;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const next = { x: point.x + dx, y: point.y + dy };
      if (cells[next.y]?.[next.x] !== '.' || visited.has(key(next))) continue;
      visited.add(key(next));
      queue.push(next);
    }
  }
  return false;
}

// An isolated island with fewer than three of every symbol can no longer
// open any holes. Assume all other tiles can be cleared, so this test only
// ends an attempt when even the most generous route is blocked.
export function canStillConnect(cells, from, to) {
  const open=cells.map(row=>[...row]);
  const seen=new Set();
  const key=(x,y)=>y*cells[0].length+x;
  for(const [y,row] of cells.entries()) for(const [x,value] of [...row].entries()) {
    if(!isPiece(value) || seen.has(key(x,y))) continue;
    const island=[{x,y}];
    const counts={};
    seen.add(key(x,y));
    for(const tile of island) {
      const kind=cells[tile.y][tile.x];
      counts[kind]=(counts[kind]??0)+1;
      for(let dy=-1;dy<=1;dy++) for(let dx=-1;dx<=1;dx++) {
        const a=tile.x+dx,b=tile.y+dy;
        if(!isPiece(cells[b]?.[a]) || seen.has(key(a,b))) continue;
        seen.add(key(a,b));
        island.push({x:a,y:b});
      }
    }
    if(Object.values(counts).some(n=>n>=3)) {
      for(const tile of island) open[tile.y][tile.x]='.';
    }
  }
  return hasWaterPath(open,from,to);
}
