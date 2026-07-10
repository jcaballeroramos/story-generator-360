//Number of sequences
var storyG=["UP","DP","TP","QP","CP","XP","VP","EP","NP","PP","LP","WP"];//Coming from GRAMMAR JSON
var story=[];
var select=Object;



function addRules(nwords){
  if (grammarload){
  //console.log('ADD grammar rules');
  //console.log ( nwords.username.length);
  //Add Rule String, string, integer (Probabilities)
  mygrammar.addRule('Country',nwords.country);
  mygrammar.addRule('Age',nwords.numbers[0].toString());
  mygrammar.addRule('Y1ear',nwords.year[0].toString());
  mygrammar.addRule('Y2ear',nwords.year[1].toString());
  mygrammar.addRule('Y3ear',nwords.year[2].toString());
  mygrammar.addRule('User',nwords.username[0]);
  //console.log(nwords.usergender);
  if(nwords.usergender=="male")
  {
    //console.log('MALE');
    var sx="he";
    var pn="his";
  }else{
    //console.log('FEMALE');
    var sx="she";
    var pn="her";
  }
  mygrammar.addRule('Sx',sx);
  mygrammar.addRule('Capital', nwords.countrycapitalCity);
  mygrammar.addRule('Job', nwords.userjob);
  mygrammar.addRule('Pn', pn);

  select.mentor=mentor[Math.floor(Math.random()*mentor.length)];
  mygrammar.addRule('Mentor', select.mentor);

  select.allies=allies[Math.floor(Math.random()*allies.length)]
  mygrammar.addRule('Allies', select.allies);

  select.enemies=enemies[Math.floor(Math.random()*enemies.length)]
  mygrammar.addRule('Enemies',select.enemies);

  select.placea=placea[Math.floor(Math.random()*placea.length)];
  mygrammar.addRule('PlaceA',select.placea);

  select.placeb=placeb[Math.floor(Math.random()*placeb.length)];
  mygrammar.addRule('PlaceB',select.placeb);

  select.placec=placec[Math.floor(Math.random()*placec.length)];
  mygrammar.addRule('PlaceC',select.placec);

  select.relatives=relatives[Math.floor(Math.random()*relatives.length)];
  mygrammar.addRule('Relatives',select.relatives);

  select.actionbad=actionbad[Math.floor(Math.random()*actionbad.length)];
  mygrammar.addRule('A1ction',select.actionbad);

  select.actiongood=actiongood[Math.floor(Math.random()*actiongood.length)];
  mygrammar.addRule('A2ction',select.actiongood);

  select.gift1=gift1[Math.floor(Math.random()*gift1.length)];
  mygrammar.addRule('Gift1',select.gift1);

  select.gift2=gift2[Math.floor(Math.random()*gift2.length)];
  mygrammar.addRule('Gift2',select.gift2);

  select.animal=animal[Math.floor(Math.random()*animal.length)];
  mygrammar.addRule('Animal',capitalize(select.animal));

  select.med=med[Math.floor(Math.random()*med.length)];
  mygrammar.addRule('Med',select.med);

  select.problem=problem[Math.floor(Math.random()*problem.length)];
  mygrammar.addRule('Prob',select.problem);

  select.transport=transport[Math.floor(Math.random()*transport.length)];
  mygrammar.addRule('Transport',select.transport);


  //HATES LIKES
  mygrammar.addRule('Hates', nwords.nouns[Math.floor(Math.random()*nwords.nouns.length)]);
  mygrammar.addRule('Likes', nwords.nouns[Math.floor(Math.random()*nwords.nouns.length)]);

  newstory();

}
else{
  //console.log('GRAMMAR NOT LOADED');
}
}

function newstory() {
  for (var j=0;j<storyG.length;j++){
    story[j]=mygrammar.expandFrom(storyG[j]);
  }
  //console.log(story);
  //createP(story);
  //playvoice(story);
}
