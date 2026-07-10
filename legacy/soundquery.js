//Audios
var numAud = 2; //Number of audios to use in A-Frame
var r=8;//Distance from center
var posj;
var indexwtagS=0;
var urlSound=[];
var soundload=false;



//FREESOUND CALL
//Get the sounds from free sound.
// Search criteria:
//MP3, duration from 5 to 10 sec.
//Array of positions
var tokenfreesound = 'YOUR_FREESOUND_API_KEY';//Freesound Token

function loadFreeSoundASK(){
  var wnounsS=[];
  var divnouns=3;
  for (var j=0;j<divnouns;j++)
  {
    wnounsS[j]='';
    for (var n=j*Math.round(nwords.nouns.length/divnouns); n<(j+1)*Math.round(nwords.nouns.length/divnouns); n++)
    {
    if(nwords.nouns[n]!=null){
    wnounsS[j]+=nwords.nouns[n]+'%2C';
    }
    }
    wnounsS[j] = wnounsS[j].substring(0, wnounsS[j].length-3);
  }
      wtagS=[select.placea,//1
      select.enemies,//2
      wnounsS[0],//3
      select.gift1+'%2C'+select.mentor,//4
      select.transport,//5
      select.allies,//6
      select.placec,//7
      wnounsS[1],//8
      select.gift2,//9
      wnounsS[2],//10
      select.enemies,//11
      nwords.country];//12
      //console.log(wtagS);
      FreeSoundASK(wtagS[indexwtagS]);

}

function FreeSoundASK(ws) {
    //console.log('Calling FreeSound:' + ws);
    var url1 = 'https://www.freesound.org/apiv2/search/text/?query=';
    var url2 = '&filter=type:(mp3%20OR%20wav)%20duration:[20%20TO%2090]';//Audios from 5 to 30
    var url3 = '&format=json&nojsoncallback=1';
    loadJSON(url1 + ws + url2 + '&token=' + tokenfreesound + url3, gotDataFS);
    //console.log(url1 + wtag + url2 + '&token=' + tokenfreesound + url3);
}

function gotDataFS(data) {
    //console.log(data);
    //var totalmax = data.count;
    var results = data.results;
    //console.log('TOTAL:' + results.length);

    //If there is no audio in freesound call the function again.
    if (results.length > 0) {
        //Array of random values. No repating numbers.
        var audioPosA = [];
        while (audioPosA.length < numAud) {
            var posRandomAudio = Math.ceil(Math.random() * results.length-1);
            var newpos = false;
            for (var i = 0; i < audioPosA.length; i++) {
                if (audioPosA[i] == posRandomAudio) {
                    newpos = true;
                    break;
                }
            }
            if (!newpos) {
                audioPosA[audioPosA.length] = posRandomAudio;
            }
        }
        //console.log("RANDOM NUMBERS:" + audioPosA);
        //Create an array with all the different positional sounds.
        posj=0;
        for (var j = 0; j < numAud; j++) {
            var id = results[audioPosA[j]].id;
            //console.log(id);
            FreeSoundASKID(id);
        }

    } else {
        FreeSoundASK(wtagS[0]);
        //console.log('NOTFOUND');
    }

}

//To get the freesound previews in MP3
function FreeSoundASKID(id) {
  var url1 = 'https://www.freesound.org/apiv2/sounds/';
  loadJSON(url1 +id+'/?token=' + tokenfreesound, gotDataFSID);
}


function gotDataFSID(data) {
  //console.log(data);
  var hq="preview-hq-mp3";
  var hqmp3 = data.previews["preview-hq-mp3"];
  urlSound.push(hqmp3);
  //createSound(hqmp3,posj);
  posj++;
if(posj==numAud){
  if(indexwtagS<storyG.length){
    indexwtagS++;
    FreeSoundASK(wtagS[indexwtagS]);
  }
  //console.log(urlSound);
}
if (urlSound.length==1){
  soundload=true;
}
}
