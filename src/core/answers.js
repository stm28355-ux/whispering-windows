// 願いの答え（1つずつ）。tools/answers.mjs が書く。手で直さない。
export const ANSWERS = {
  meadow: [
    [["plant","sheep",null],["animal",null,null],[null,"double",null]],
    [["plant","sheep",null],["animal","sheep",null],["animal","double",null]],
    [["plant","sheep",null],["animal","double",null],["animal","double",null]],
  ],
  snow: [
    [["white","crowd",null],["red","white",null],["white","crowd",null]],
    [["white","crowd",null],["red","white",null],["white","crowd",null]],
    [["even","white",null],["red","white",null],["white","crowd",null]],
  ],
  harbor: [
    [["sky","sink",null],["sea","rise",null],["blue","double",null],[null,null,null]],
    [["sky","sink",null],["sea","rise",null],["blue","sheep",null],["animal","rise",null]],
    [["sky","sink",null],["sea","rise",null],["blue",null,null],["animal","crowd","again"]],
  ],
  night: [
    [["twin","lonely","again"],["gap","split",null],[null,"lonely",null],[null,null,"again"]],
    [["twin","lonely","again"],["gap","split",null],[null,"lonely",null],[null,null,"again"]],
    [["twin","lonely",null],["gap","split",null],[null,"lonely",null],["twin","crowd","again"]],
  ],
  market: [
    [["even","level",null],["made",null,null],["most","motley",null],["most","motley",null]],
    [["even","level",null],["made","level",null],["most","motley",null],["most","motley",null]],
    [["even","level","near"],["made","level","not"],[null,"motley",null],["most",null,null]],
  ],
  forest: [
    [["legs","moth",null],["wing","crowd",null],[null,"red",null],["pair",null,null],[null,null,"not"]],
    [["legs","moth","not"],["wing",null,null],[null,"red",null],["pair",null,null],["wing","moth","not"]],
    [["legs","moth","not"],["wing","double",null],["animal","red",null],["pair","lonely","again"],["blue","crowd","not"]],
  ],
  clock: [
    [["edge","gold",null],["same",null,null],[null,"gather",null],["rest","gold",null],["least",null,null]],
    [["edge","gold",null],["same",null,null],["blue","gather",null],["rest","gather",null],["least",null,null]],
    [["edge","gold",null],["same","crowd","again"],["blue","gather",null],["rest","gather",null],["least","lonely",null]],
  ],
  top: [
    [["gold",null,null],[null,"split",null],["animal","crowd","near"],[null,"crowd",null],[null,null,"echo"],["animal","split",null]],
    [["gold",null,null],[null,"split",null],["plant","sheep","near"],["animal","crowd",null],[null,null,"echo"],["animal","crowd","echo"]],
    [["gold",null,null],[null,"split",null],["white","sheep","near"],["red","crowd","echo"],["animal","crowd","echo"],["animal","split",null]],
  ],
};
