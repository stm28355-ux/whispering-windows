// 願いの答え（1つずつ）。tools/answers.mjs が書く。手で直さない。
export const ANSWERS = {
  meadow: [
    [["plant","sheep",null],["animal",null,null],[null,"double",null]],
    [["plant","sheep",null],["animal","sheep",null],["animal","double",null]],
    [["plant","sheep",null],["animal","double",null],["animal","double",null]],
  ],
  snow: [
    [["animal","white",null],["red","white",null],["white","crowd",null]],
    [["animal","crowd",null],["red","white",null],["white","crowd",null]],
    [["white","white","not"],["red","white",null],["white","crowd",null]],
  ],
  harbor: [
    [["sky","double",null],["sky","sink",null],["sea","rise",null],["blue",null,null]],
    [["plant","sheep",null],["sky","sink",null],["sea","rise",null],["blue","rise",null]],
    [["twin","split",null],["sky","sink",null],["sea","rise",null],["blue",null,null]],
  ],
  night: [
    [["gap","lonely",null],["twin","lonely",null],["gap","split",null],[null,null,"again"]],
    [[null,"lonely",null],["twin",null,null],["gap","split",null],["twin","split","again"]],
    [["gap","lonely","again"],["twin","lonely",null],["gap","split",null],[null,null,"again"]],
  ],
  market: [
    [["made","motley",null],["even","level",null],["made","double",null],["most","motley",null]],
    [["made","motley",null],["even","level",null],["made","double",null],["most","motley",null]],
    [["least","motley","again"],["even","level",null],["made","level","not"],["most",null,null]],
  ],
  forest: [
    [["animal","moth",null],["legs","moth",null],["wing","red",null],["pair",null,null],["plant","crowd","not"]],
    [["pair","moth","not"],["legs","moth",null],["wing","red",null],["pair",null,null],[null,null,"not"]],
    [["legs","red",null],["legs","moth","not"],["wing","red",null],["pair","moth",null],[null,null,"not"]],
  ],
  clock: [
    [["same","gold",null],["rest","gather",null],["edge","gold",null],["same",null,null],["least","gather",null]],
    [["same","gold",null],["rest","gather",null],["edge","gold",null],["same",null,null],["least","gather",null]],
    [["rest","gold",null],["rest","gather",null],["edge","gold",null],["same","lonely",null],["least","gather",null]],
  ],
  top: [
    [[null,null,null],["gold","split",null],[null,null,"near"],[null,"crowd",null],[null,null,"echo"],["animal","crowd","echo"]],
    [["red","white",null],["gold","split",null],[null,null,"near"],["white","crowd",null],["animal","crowd","echo"],["animal","split",null]],
    [["plant","sheep",null],["gold","split",null],[null,null,"near"],["animal","crowd","again"],["gap","lonely","echo"],["animal","crowd","echo"]],
  ],
};
