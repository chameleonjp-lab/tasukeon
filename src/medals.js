// Maximum turns, then an optional goal for a single release.
// A positive goal counts cleared pieces, a negative one counts distinct patterns.
const goals = [
  [3],[3],[3],[6,-3],[3],[3,4],[3],[4],[4,-2],[4,10],
  [3,-2],[4,7],[4,-3],[4,-2],[4,9],[5,8],[5,-3],[4,-2],[3,7],[5,10],
  [5,-3],[4,8],[4,-2],[5,9],[5,-2],[5,4],[3,7],[4,-3],[4,-2],[4,9],
  [3,-3],[5,10],[4,-3],[4,8],[4,-2],[5,-3],[3,-2],[5,9],[4,-3],[5,-3],
  [4,-3],[3,9],[4,-2],[4,6],[5,-3],[4],[4,-3],[6,12],[5,10],[4,-2],
];

export function medal(game) {
  const [turns,target=0]=goals[Number(game.stage.id)-1];
  const condition=target<0 ? `${-target}種類同時` : target ? `一度に${target}個` : '';
  const matched=target<0 ? game.mostKinds>=-target : game.largest>=target;
  return {
    turns,
    label:`${turns}手以内`+(condition?' ＋ '+condition:''),
    matched:!!target && matched,
    earned:!!game.result?.won && game.turn<=turns && matched,
  };
}
