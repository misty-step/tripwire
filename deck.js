import everyday from "./topics/everyday.js";
import outside from "./topics/outside.js";
import people from "./topics/people.js";

// Position is the permanent ID in active games and phone histories. Append only.
const original = `What goes in a beach bag?|towel,sunscreen,sandals,hat,book,water,sunglasses,snacks
Things in a junk drawer|batteries,tape,key,pen,scissors,charger,rubber band,coin
Things at a wedding|flowers,cake,ring,music,vows,toast,dancing,photographer
Things a dog steals|sock,shoe,sandwich,ball,bone,toy,blanket,attention
Things on a fridge door|magnet,photo,list,art,calendar,menu,note,invitation
Things in a car|keys,charger,sunglasses,receipt,water,gum,change,map
Things in a hotel room|soap,towel,robe,pen,slippers,shampoo,bed,pillow
Things at a campsite|tent,fire,lantern,cooler,marshmallow,chair,log,bear
Things under a sofa|coin,toy,sock,dust,remote,crumb,hair tie,pen
Things that come in pairs|shoes,socks,eyes,ears,gloves,twins,earrings,hands
Reasons to be late|traffic,slept in,train,bus,alarm,kids,weather,car trouble
Things you might rent|car,house,bike,boat,apartment,movie,suit,skis
Things that melt|ice,ice cream,chocolate,butter,cheese,snow,wax,plastic
Things that stick|glue,tape,gum,honey,sticker,sap,magnet,peanut butter
Things at a birthday party|cake,balloons,presents,candles,people,pizza,music,ice cream
Things at the airport|plane,bag,security,passport,gate,coffee,pilot,ticket
Things with a handle|door,mug,pan,bag,drawer,suitcase,knife,umbrella
Things you blow up|balloon,tyre,pool,mattress,beach ball,bubble,raft,photo
Things you can catch|ball,cold,fish,bus,train,flu,breath,frisbee
Things you can crack|egg,joke,code,nut,knuckles,glass,phone,window
Things in a cinema|popcorn,screen,seats,people,soda,candy,film,tickets
Things that beep|car,alarm,phone,microwave,watch,timer,truck,scanner
Animals that hop|rabbit,kangaroo,frog,grasshopper,toad,cricket,wallaby,bird
Things at a concert|music,band,guitar,lights,stage,people,drinks,microphone
Things in a school bag|book,pen,pencil,notebook,lunch,eraser,water,laptop
Things in a bakery|bread,cake,cookies,croissant,muffin,donut,pie,flour
What goes on pizza?|cheese,pepperoni,sauce,pineapple,mushrooms,olives,onion,ham
Things in a freezer|ice,ice cream,pizza,peas,meat,fruit,vegetables,fish
Things with wheels|car,bike,bus,truck,skateboard,chair,cart,scooter
Things you can fold|paper,clothes,laundry,towel,shirt,chair,cards,napkin
Things people collect|stamps,coins,cards,rocks,books,shoes,art,toys
Things you can spill|milk,water,coffee,juice,tea,wine,beans,secrets
Things that fly|bird,plane,helicopter,bee,kite,butterfly,bat,fly
Things you put on toast|butter,jam,peanut butter,egg,avocado,honey,cheese,chocolate
Things that float|boat,wood,ice,leaf,balloon,duck,cork,ball
Things with keys|car,door,house,piano,keyboard,lock,safe,hotel
Things you can tie|shoes,knot,tie,hair,rope,bow,ribbon,score
Things made of glass|window,bottle,cup,mirror,glasses,vase,jar,door
What can keep you awake?|coffee,noise,stress,phone,music,baby,light,snoring
Things in a garden|flowers,grass,tree,plants,dirt,hose,vegetables,bugs
Things you lose often|keys,phone,wallet,socks,glasses,money,time,mind
Things you do on a rainy day|read,sleep,watch TV,stay inside,cook,play games,watch movies,drink tea
Things in a museum|art,painting,statue,dinosaur,bones,people,history,sculpture
Things in a playground|slide,swing,kids,sand,seesaw,monkey bars,bench,ball
Things you can break|glass,bone,heart,window,promise,record,phone,rule
Things you can peel|banana,orange,apple,potato,carrot,onion,skin,egg
Things with a tail|dog,cat,monkey,horse,mouse,kite,lion,fox
Things that are red|apple,tomato,fire truck,rose,blood,strawberry,cherry,stop sign
Things a pirate might carry|map,parrot,treasure,compass,hat,rum,hook,spyglass
Things you blame on the dog|smell,mess,noise,fart,homework,missing food,broken vase,hair
Things you would save from a sinking ship|phone,dog,food,water,life jacket,money,friend,photos
Things you might haunt as a ghost|house,school,castle,ex,graveyard,hotel,attic,office
Terrible places to fall asleep|wheel,work,class,train,toilet,bath,church,date
Things you pretend to understand|math,wine,art,politics,sports,joke,taxes,crypto
Things a magician makes disappear|rabbit,coin,card,person,hat,watch,scarf,money
Things you hide before guests arrive|laundry,dishes,clothes,mess,trash,toys,dust,shoes
Things people lie about on a date|age,height,job,money,hobbies,ex,weight,interests
Things you could wear as a crown|hat,flowers,bucket,bowl,paper,leaves,towel,tiara
Things you shout at a screen|no,yes,go,stop,run,why,come on,what
Things a dragon guards|gold,treasure,princess,eggs,castle,cave,jewels,bridge
Things that ruin a picnic|rain,ants,bees,wind,birds,bugs,dog,heat
Things you whisper|secret,gossip,password,name,love,surprise,sorry,rumor
Things worth queuing for|food,tickets,concert,coffee,ride,ice cream,toilet,free stuff
Things you should never microwave|metal,foil,egg,phone,fork,spoon,plastic,grapes`;

// Blank lines group related topics for variety, without changing their IDs.
export const deck = [original, everyday, outside, people]
  .join("\n\n")
  .split("\n\n")
  .flatMap((section, family) =>
    section.split("\n").map((line) => {
      const [prompt, words] = line.split("|");
      return { prompt, words: words.split(","), family };
    }),
  );
