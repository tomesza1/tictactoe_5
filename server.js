const express = require("express");
const http = require("http");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

//Ez az induló blokk egy Express + Socket.IO alapú szervert hoz létre, ami képes:
//- statikus fájlokat kiszolgálni (pl. index.html, style.css, client.js)
//- valós idejű eseményeket kezelni (pl. lépések, győzelem, újraindítás)

app.use(express.static(__dirname + "/public"));

//- Ez az utasítás azt mondja az Express szervernek:
//„Szolgáld ki automatikusan a public mappában található fájlokat, ha a böngésző kéri őket.”
//Ha például a böngésző kéri a /style.css fájlt, akkor az Express megkeresi a public/style.css fájlt és visszaküldi.
//Az __dirname egy globális változó, ami mindig az aktuális fájl könyvtárát jelenti, így biztosítja, hogy a public 
// mappa elérési útja helyes legyen, függetlenül attól, honnan futtatod a szervert.
//A public mappában szokás elhelyezni az index.html-t, a stílusokat, a kliensoldali JavaScriptet, képeket stb.

const jatekosok = {}; //Létrehoz egy üres objektumot (kulcs-érték párost), amelyet jatekosok néven tárolunk.

let aktualis = "X"; //Létrehoz egy változót aktualis néven, értéke: "X". Jelzi: éppen melyik játékos van soron a játékban.

io.on("connection", (socket) => { //Ez az esemény akkor fut le, amikor egy új kliens csatlakozik a szerverhez.
//A socket objektum az adott klienssel való kommunikációt teszi lehetővé.

  console.log("Csatlakozott:", socket.id); //Kiírja a konzolra, hogy melyik kliens csatlakozott (azonosítóval).

  if (!jatekosok["X"]) { //Ha még nincs „X” játékos,
    jatekosok["X"] = socket; // akkor az új socket lesz az. 
    socket.emit("jatekos-csatlakozott", "X"); //Értesíti a klienst, hogy ő az „X” játékos.

  } else if (!jatekosok["O"]) { //Ha „X” már foglalt, de „O” még szabad,
    jatekosok["O"] = socket; //akkor az új socket lesz az „O”

    socket.emit("jatekos-csatlakozott", "O"); //Értesíti a klienst, hogy ő az „O” játékos.

  } else { //Ha már van „X” és „O” is, akkor 
    socket.emit("jatekter-teli"); //a kliens értesítést kap, arról, hogy a játékter tele van,
    return socket.disconnect(); // majd lekapcsolódik.
  }

  socket.on("lepes", ({ id, jel }) => { //A kliens küld egy „lépés” eseményt, benne az id (mező) és jel (X vagy O).
    const ellenfel = jel === "X" ? jatekosok["O"] : jatekosok["X"]; //Meghatározza az ellenfelet: ha te „X” vagy, akkor 
    // az „O” az ellenfél, és fordítva.

    if (ellenfel) { //Ha van ellenfél, akkor 
      ellenfel.emit("ellenfel-lepett", { id, jel }); // neki továbbítja a lépést.
    }
    aktualis = jel === "X" ? "O" : "X"; // Frissíti, hogy ki következik (váltás X ↔ O).
  });

  socket.on("gyozelem", (gyoztes) => { //Ha valamelyik kliens győzelmet jelent, akkor 
    io.emit("gyozelem", gyoztes); // a szerver minden kliensnek továbbítja az eseményt.
  });

  socket.on("disconnect", () => { // Ha a kliens lekapcsolódik, akkor 
    console.log("Kilépett:", socket.id); // naplózza a konzolon.
    for (const j of ["X", "O"]) {
      if (jatekosok[j] === socket) {
        delete jatekosok[j];
      }
    } // Megnézi, hogy az adott socket volt-e „X” vagy „O”, és törli a játékoslistából.
    aktualis = "X"; // Visszaállítja az aktuális játékost „X”-re — új játékra készül.
  });

  socket.on("ujrainditas-keres", () => { //Ha egy játékos újraindítást kér, akkor
    socket.broadcast.emit("ujrainditas-vegrehajtas"); // a szerver az ellenfélnek továbbítja az eseményt.
  }); 

});

server.listen(3000, () => { //Elindítja Node.js HTTP szervert, ami így volt létrehozva:const server = http.createServer(app);
  //Figyela 3000-es porton, ha a böngészőben beírod: http://localhost:3000, akkor a szerver válaszolni fog.
  //A második paraméter egy callback függvény, ami akkor fut le, amikor a szerver sikeresen elindult.

  console.log("Szerver fut a 3000-es porton"); // Ez a callback függvény tartalma.
  //Kiírja a konzolra, a szerver elindult, és melyik porton figyel, azért hasznos, hogy lásd: minden rendben működik.
});