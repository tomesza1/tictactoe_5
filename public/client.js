document.addEventListener("DOMContentLoaded", () => { //Csak akkor fusson le, amikor az egész HTML dokumentum betöltődött.
  //Így nem próbálunk meg DOM-elemekhez hozzáférni, amik még nem léteznek.
  const socket = io(); //Létrehoz egy kapcsolatot a szerverrel a Socket.IO segítségével. 
  // Ez a kapcsolat teszi lehetővé a valós idejű kommunikációt a játékosok között.
  let jatekosJel = null; //Ez a változó fogja tárolni, hogy az adott kliens „X” vagy „O” játékos.

  let aktualisJatekos = "X"; //Ez jelzi, hogy éppen melyik játékos van soron.
  const tabla = {}; //Ez egy objektum, amely a játékmezők állapotát tárolja: pl. {"11":"X","12":"O"}
  let kovetkezoKezdo = "X"; // Ez segít nyomon követni, hogy ki kezdje a következő játékot.

  const korKiiras = document.getElementById("kor-kiiras"); //Ez az elem jeleníti meg a körinformációt
  const gyozelemEffekt = document.getElementById("gyozelem-effekt"); //Ez az elem jeleníti meg a győzelmi információt

  document.querySelectorAll(".button").forEach(gomb => { //Lekéri az összes mezőt, amik a játéktáblát alkotják.
    const id = gomb.id;
    tabla[id] = ""; //Minden mezőhöz hozzárendeli az üres értéket a tabla objektumban.

    gomb.addEventListener("click", () => { //Hozzáad egy kattintásfigyelőt minden mezőhöz.
      if (tabla[id] !== "" || aktualisJatekos !== jatekosJel) return; //Ha a mező már foglalt, vagy nem a játékos van soron, 
      // akkor nem történik semmi.

      tabla[id] = jatekosJel; //Beírja a játékos jelét a mezőbe, 
      gomb.textContent = jatekosJel; // és frissíti a táblát.

      // Ellenőrzés győzelemre
      const sor = parseInt(id[0]); //A mező azonosítójából kiszedi a sor számát.
      const oszlop = parseInt(id[1]); //A mező azonosítójából kiszedi az oszlop számát.

      const gyoztesMezok = checkVictory(sor, oszlop, jatekosJel); //Meghívja a győzelemellenőrző függvényt.
      if (gyoztesMezok) { //Ha van győzelem, elküldi a szervernek a győztes jelet és a győztes mezőket.        
        socket.emit("gyozelem", { gyoztes: jatekosJel, mezok: gyoztesMezok });
      }      

      socket.emit("lepes", { id, jel: jatekosJel }); // a lépést leküldi a másik félnek
      aktualisJatekos = null; // letiltás következő körig
    });
  });

  socket.on("jatekos-csatlakozott", jel => { //A szerver visszajelzi, hogy a kliens „X” vagy „O” lett.
    jatekosJel = jel;
    korKiiras.textContent = `Kör: ${aktualisJatekos} (te vagy: ${jatekosJel})`;//Frissíti a körinformációt.
  });

  socket.on("ellenfel-lepett", ({ id, jel }) => {
    tabla[id] = jel;
    document.getElementById(id).textContent = jel;
    aktualisJatekos = jel === "X" ? "O" : "X";
    korKiiras.textContent = `Kör: ${aktualisJatekos} (te vagy: ${jatekosJel})`;
  }); //Ha az ellenfél lépett, frissíti a mezőt, és váltja a körinformációt.

  socket.on("gyozelem", adat => {
  const gyoztes = adat.gyoztes;
  const mezok = adat.mezok; //A szerver küldi a győztes adatait.

  gyozelemEffekt.textContent = `${gyoztes} nyert! 🎉`;
  gyozelemEffekt.classList.remove("rejtes"); //- Megjeleníti a győzelmi animációt.

  // pontszám növelése
  const pontElem = document.getElementById(`pont-${gyoztes}`);
  pontElem.textContent = parseInt(pontElem.textContent) + 1;

  aktualisJatekos = null; //Leállítja a játékot.

  // győztes mezők villogtatása
  mezok.forEach(id => {
    document.getElementById(id).classList.add("villogas");
  });

  // kattintások letiltása
  document.querySelectorAll(".button").forEach(btn => {
    btn.style.pointerEvents = "none";
  });

  setTimeout(() => {
    gyozelemEffekt.classList.add("rejtes");
  }, 3000); //- 3 másodperc után eltünteti a győzelmi animációt.
});


  socket.on("ujrainditas-vegrehajtas", () => {
    ujrainditTablat();
  }); //- Ha az ellenfél újraindítást kér, a kliens is újraindítja a táblát.

  // győzelem ellenőrző függvény
  function checkVictory(row, col, jel) {
    const directions = [
      [0, 1], [1, 0], [1, 1], [1, -1]
    ]; //- Négy irányban keres: vízszintesen, függőlegesen, átlósan.

    for (let [dr, dc] of directions) {
      let matched = [`${row}${col}`]; //Elindul a kiválasztott mezőből.

      let r = row + dr, c = col + dc;
      while (tabla[`${r}${c}`] === jel) {
        matched.push(`${r}${c}`);
        r += dr; c += dc;
      } //- Előre halad az adott irányban.

      r = row - dr, c = col - dc;
      while (tabla[`${r}${c}`] === jel) {
        matched.push(`${r}${c}`);
        r -= dr; c -= dc;
      } //Visszafelé is ellenőriz.

      if (matched.length >= 5) return matched; //Ha legalább 5 egymás melletti mező van, visszaadja őket. 

    }

    return null; //Ha nincs legalább 5, akkor null-t ad vissza.
  }

  document.getElementById("ujrainditas").addEventListener("click", () => { //- Figyeli az „Új játék” gombot.
    document.querySelectorAll(".button").forEach(btn => {
      socket.emit("ujrainditas-keres"); // üzenet a szervernek
      // saját kliensnél is újraindítjuk a táblát
      ujrainditTablat();

    });

    aktualisJatekos = "X"; // új játékot mindig X kezdi?
    korKiiras.textContent = `Kör: ${aktualisJatekos} (te vagy: ${jatekosJel})`;
  });

  function ujrainditTablat() {
    document.querySelectorAll(".button").forEach(btn => {
      btn.textContent = "";
      btn.style.pointerEvents = "auto";
      tabla[btn.id] = "";
      btn.classList.remove("villogas"); // ha volt villogás, töröljük
    });

    // Kezdőjátékos beállítás és váltás
    //aktualisJatekos = kovetkezoKezdo;
    kovetkezoKezdo = kovetkezoKezdo === "X" ? "O" : "X";

    korKiiras.textContent = `Kör: ${aktualisJatekos} (te vagy: ${jatekosJel})`;
  }

});

