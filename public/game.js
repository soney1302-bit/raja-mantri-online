const socket = io();

let myPlayerId = null;
let myRoomCode = null;
let isHost = false;


// ===============================
// ELEMENTS
// ===============================

const homeScreen = document.getElementById("homeScreen");
const lobbyScreen = document.getElementById("lobbyScreen");
const roleScreen = document.getElementById("roleScreen");
const resultScreen = document.getElementById("resultScreen");

const playerName = document.getElementById("playerName");
const roomCodeInput = document.getElementById("roomCodeInput");

const createBtn = document.getElementById("createBtn");
const joinBtn = document.getElementById("joinBtn");

const startBtn = document.getElementById("startBtn");

const roomCode = document.getElementById("roomCode");
const playerCount = document.getElementById("playerCount");

const playersList = document.getElementById("playersList");

const homeMessage = document.getElementById("homeMessage");
const lobbyMessage = document.getElementById("lobbyMessage");

const roleEmoji = document.getElementById("roleEmoji");
const roleName = document.getElementById("roleName");
const roleDescription = document.getElementById("roleDescription");
const rolePoints = document.getElementById("rolePoints");

const roundNumber = document.getElementById("roundNumber");

const rajaInfo = document.getElementById("rajaInfo");

const mantriArea = document.getElementById("mantriArea");
const guessButtons = document.getElementById("guessButtons");

const waitingArea = document.getElementById("waitingArea");

const resultEmoji = document.getElementById("resultEmoji");
const resultTitle = document.getElementById("resultTitle");
const resultMessage = document.getElementById("resultMessage");

const finalRolesList = document.getElementById("finalRolesList");

const nextRoundBtn = document.getElementById("nextRoundBtn");

const errorBox = document.getElementById("errorBox");


// ===============================
// SCREEN
// ===============================

function showScreen(screen) {

    homeScreen.classList.add("hidden");
    lobbyScreen.classList.add("hidden");
    roleScreen.classList.add("hidden");
    resultScreen.classList.add("hidden");

    screen.classList.remove("hidden");
}


// ===============================
// CREATE ROOM
// ===============================

createBtn.addEventListener("click", () => {

    const name = playerName.value.trim();

    if (!name) {
        showHomeMessage("Pehle apna naam enter karo.");
        return;
    }

    socket.emit("createRoom", {
        name: name
    });
});


// ===============================
// JOIN ROOM
// ===============================

joinBtn.addEventListener("click", () => {

    const name = playerName.value.trim();

    const code = roomCodeInput.value.trim().toUpperCase();

    if (!name) {
        showHomeMessage("Pehle apna naam enter karo.");
        return;
    }

    if (!code) {
        showHomeMessage("Room code enter karo.");
        return;
    }

    socket.emit("joinRoom", {
        name: name,
        roomCode: code
    });
});


// ===============================
// ROOM CREATED
// ===============================

socket.on("roomCreated", data => {

    myPlayerId = data.playerId;

    myRoomCode = data.roomCode;

    isHost = true;

    roomCode.textContent = myRoomCode;

    startBtn.classList.add("hidden");

    showScreen(lobbyScreen);
});


// ===============================
// ROOM JOINED
// ===============================

socket.on("roomJoined", data => {

    myPlayerId = data.playerId;

    myRoomCode = data.roomCode;

    isHost = false;

    roomCode.textContent = myRoomCode;

    startBtn.classList.add("hidden");

    showScreen(lobbyScreen);
});


// ===============================
// ROOM UPDATE
// ===============================

socket.on("roomUpdate", data => {

    roomCode.textContent = data.roomCode;

    playerCount.textContent =
        `${data.playerCount}/4`;

    playersList.innerHTML = "";

    data.players.forEach((player, index) => {

        const div = document.createElement("div");

        div.className = "player";

        let hostText = "";

        if (index === 0) {
            hostText = `<span class="host"> 👑 HOST</span>`;
        }

        div.innerHTML = `
            <span class="player-name">
                ${index + 1}. ${escapeHtml(player.name)}
            </span>

            ${hostText}
        `;

        playersList.appendChild(div);
    });

    if (data.playerCount === 4) {

        lobbyMessage.textContent =
            "🎉 4 players ready!";

        if (isHost) {
            startBtn.classList.remove("hidden");
        }

    } else {

        lobbyMessage.textContent =
            `⏳ ${4 - data.playerCount} player aur chahiye...`;

        startBtn.classList.add("hidden");
    }
});


// ===============================
// READY
// ===============================

socket.on("readyToStart", data => {

    lobbyMessage.textContent =
        "🎉 4 players ready! Host game start kare.";
});


// ===============================
// START GAME
// ===============================

startBtn.addEventListener("click", () => {

    socket.emit("startGame");

});


// ===============================
// ROLE ASSIGNED
// ===============================

socket.on("roleAssigned", data => {

    showScreen(roleScreen);

    roundNumber.textContent = data.round;

    rolePoints.textContent =
        data.points;

    mantriArea.classList.add("hidden");

    waitingArea.classList.remove("hidden");

    rajaInfo.classList.add("hidden");

    setRole(data.role);
});


// ===============================
// ROLE DESIGN
// ===============================

function setRole(role) {

    if (role === "Raja") {

        roleEmoji.textContent = "👑";

        roleName.textContent = "RAJA";

        roleDescription.textContent =
            "Aap Raja hain. Mantri ko pata hai ki Chor kaun ho sakta hai. Mantri ke guess ka wait karein.";

    }

    else if (role === "Mantri") {

        roleEmoji.textContent = "🧠";

        roleName.textContent = "MANTRI";

        roleDescription.textContent =
            "Aapka kaam hai Chor ko pehchanna. Dhyan se socho!";

    }

    else if (role === "Sipahi") {

        roleEmoji.textContent = "👮";

        roleName.textContent = "SIPAHI";

        roleDescription.textContent =
            "Aap Sipahi hain. Apni identity secret rakho aur Mantri ke guess ka wait karo.";

    }

    else if (role === "Chor") {

        roleEmoji.textContent = "🥷";

        roleName.textContent = "CHOR";

        roleDescription.textContent =
            "Aap Chor hain! Apni identity chhupao aur Mantri ko confuse karo.";

    }
}


// ===============================
// RAJA INFO
// ===============================

socket.on("rajaInfo", data => {

    rajaInfo.classList.remove("hidden");

    rajaInfo.innerHTML = `
        👑 <b>Raja ki secret information:</b><br><br>
        Mantri hai:
        <strong>${escapeHtml(data.mantriName)}</strong>
    `;
});


// ===============================
// MANTRI TURN
// ===============================

socket.on("mantriTurn", data => {

    mantriArea.classList.remove("hidden");

    waitingArea.classList.add("hidden");

    guessButtons.innerHTML = "";

    data.targets.forEach(target => {

        const button = document.createElement("button");

        button.className = "guess-button";

        button.textContent =
            `🔍 ${target.name}`;

        button.addEventListener("click", () => {

            const confirmGuess =
                confirm(
                    `Kya ${target.name} Chor hai?`
                );

            if (!confirmGuess) return;

            // Buttons disable
            document
                .querySelectorAll(".guess-button")
                .forEach(btn => {
                    btn.disabled = true;
                });

            socket.emit("mantriGuess", {
                targetId: target.id
            });

        });

        guessButtons.appendChild(button);
    });
});


// ===============================
// ROUND RESULT
// ===============================

socket.on("roundResult", data => {

    showScreen(resultScreen);

    if (data.correct) {

        resultEmoji.textContent = "🎉";

        resultTitle.textContent =
            "MANTRI WON!";

    } else {

        resultEmoji.textContent = "🥷";

        resultTitle.textContent =
            "CHOR ESCAPED!";

    }

    resultMessage.textContent =
        data.message;
});


// ===============================
// FINAL ROLES
// ===============================

socket.on("finalRoles", data => {

    finalRolesList.innerHTML = "";

    data.players.forEach(player => {

        const div = document.createElement("div");

        div.className = "final-player";

        let emoji = "❓";

        if (player.role === "Raja") {
            emoji = "👑";
        }

        if (player.role === "Mantri") {
            emoji = "🧠";
        }

        if (player.role === "Sipahi") {
            emoji = "👮";
        }

        if (player.role === "Chor") {
            emoji = "🥷";
        }

        div.innerHTML = `
            <span>
                ${emoji}
                ${escapeHtml(player.name)}
            </span>

            <strong>
                ${player.role}
            </strong>

            <span>
                +${player.roundPoints}₹
                <br>
                <small>
                    Total: ${player.totalScore}₹
                </small>
            </span>
        `;

        finalRolesList.appendChild(div);

    });

});


// ===============================
// NEXT ROUND
// ===============================

nextRoundBtn.addEventListener("click", () => {

    socket.emit("nextRound");

});


// ===============================
// COPY ROOM CODE
// ===============================

document
    .getElementById("copyRoomBtn")
    .addEventListener("click", async () => {

        try {

            await navigator.clipboard.writeText(
                myRoomCode
            );

            lobbyMessage.textContent =
                "✅ Room code copied!";

        } catch {

            lobbyMessage.textContent =
                "Room code: " + myRoomCode;
        }
    });


// ===============================
// ERROR
// ===============================

socket.on("errorMessage", message => {

    showError(message);

});


// ===============================
// FUNCTIONS
// ===============================

function showHomeMessage(message) {

    homeMessage.textContent =
        message;
}


function showError(message) {

    errorBox.textContent =
        message;

    errorBox.classList.remove("hidden");

    setTimeout(() => {

        errorBox.classList.add("hidden");

    }, 3500);
}


function escapeHtml(text) {

    const div =
        document.createElement("div");

    div.textContent = text;

    return div.innerHTML;
}


// ===============================
// CONNECTION
// ===============================

socket.on("connect", () => {

    console.log(
        "Connected to game server:",
        socket.id
    );

});