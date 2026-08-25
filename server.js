const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const path = require("path");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const PORT = 3000;

app.use(express.static(path.join(__dirname, "public")));

const rooms = new Map();

const ROLE_POINTS = {
    Raja: 1000,
    Mantri: 500,
    Sipahi: 300,
    Chor: 0
};

function createRoomCode() {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

    let code = "";

    for (let i = 0; i < 6; i++) {
        code += chars[Math.floor(Math.random() * chars.length)];
    }

    if (rooms.has(code)) {
        return createRoomCode();
    }

    return code;
}

function shuffle(array) {
    const arr = [...array];

    for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));

        [arr[i], arr[j]] = [arr[j], arr[i]];
    }

    return arr;
}

function getPublicPlayers(room) {
    return room.players.map(player => ({
        id: player.id,
        name: player.name,
        score: player.score
    }));
}

function updateRoom(roomCode) {
    const room = rooms.get(roomCode);

    if (!room) return;

    io.to(roomCode).emit("roomUpdate", {
        roomCode,
        players: getPublicPlayers(room),
        playerCount: room.players.length,
        status: room.status
    });
}


// ==========================================
// START ROUND
// ==========================================

function startRound(roomCode) {

    const room = rooms.get(roomCode);

    if (!room) return;

    if (room.players.length !== 4) return;

    const roles = shuffle([
        "Raja",
        "Mantri",
        "Sipahi",
        "Chor"
    ]);

    room.players.forEach((player, index) => {

        player.role = roles[index];

        // Har round ka fresh role score
        player.roundPoints = ROLE_POINTS[player.role];
    });
	

    room.status = "playing";
    room.currentRound++;

    const raja = room.players.find(
        player => player.role === "Raja"
    );

    const mantri = room.players.find(
        player => player.role === "Mantri"
    );

    // Raja ko Mantri ka naam pata hoga
    if (raja && mantri) {

        io.to(raja.id).emit("rajaInfo", {
            mantriId: mantri.id,
            mantriName: mantri.name
        });
    }

    // Har player ko sirf apna role
    room.players.forEach(player => {

        io.to(player.id).emit("roleAssigned", {
            role: player.role,
            points: player.roundPoints,
            round: room.currentRound
        });
    });

    // Mantri ke liye possible guesses
    if (mantri) {

        const possibleTargets = room.players
            .filter(player =>
                player.id !== mantri.id &&
                player.role !== "Raja"
            )
            .map(player => ({
                id: player.id,
                name: player.name
            }));

        io.to(mantri.id).emit("mantriTurn", {
            targets: possibleTargets
        });
    }

    updateRoom(roomCode);
}


// ==========================================
// CONNECTION
// ==========================================

io.on("connection", socket => {

    console.log("Player connected:", socket.id);


    // ======================================
    // CREATE ROOM
    // ======================================

    socket.on("createRoom", ({ name }) => {

        if (!name || !name.trim()) {

            socket.emit(
                "errorMessage",
                "Naam enter karo."
            );

            return;
        }

        const roomCode = createRoomCode();

        const player = {
            id: socket.id,
            name: name.trim(),
            role: null,
            score: 0,
            roundPoints: 0
        };

        rooms.set(roomCode, {

            players: [player],

            status: "waiting",

            currentRound: 0
        });

        socket.join(roomCode);

        socket.roomCode = roomCode;

        socket.emit("roomCreated", {

            roomCode,

            playerId: socket.id
        });

        updateRoom(roomCode);

        console.log(
            `Room ${roomCode} created by ${name}`
        );
    });


    // ======================================
    // JOIN ROOM
    // ======================================

    socket.on("joinRoom", ({ roomCode, name }) => {

        if (!name || !name.trim()) {

            socket.emit(
                "errorMessage",
                "Naam enter karo."
            );

            return;
        }

        if (!roomCode) {

            socket.emit(
                "errorMessage",
                "Room code enter karo."
            );

            return;
        }

        roomCode = roomCode
            .trim()
            .toUpperCase();

        const room = rooms.get(roomCode);

        if (!room) {

            socket.emit(
                "errorMessage",
                "Room nahi mila."
            );

            return;
        }

        if (room.players.length >= 4) {

            socket.emit(
                "errorMessage",
                "Room already full hai."
            );

            return;
        }

        if (room.status !== "waiting") {

            socket.emit(
                "errorMessage",
                "Game already start ho chuka hai."
            );

            return;
        }

        const player = {

            id: socket.id,

            name: name.trim(),

            role: null,

            score: 0,

            roundPoints: 0
        };

        room.players.push(player);

        socket.join(roomCode);

        socket.roomCode = roomCode;

        socket.emit("roomJoined", {

            roomCode,

            playerId: socket.id
        });

        updateRoom(roomCode);

        console.log(
            `${name} joined room ${roomCode}`
        );

        if (room.players.length === 4) {

            io.to(roomCode).emit(
                "readyToStart",
                {
                    message: "4 players ready!"
                }
            );
        }
    });


    // ======================================
    // START GAME
    // ======================================

    socket.on("startGame", () => {

        const roomCode = socket.roomCode;

        if (!roomCode) return;

        const room = rooms.get(roomCode);

        if (!room) return;

        // First player = host
        if (room.players[0].id !== socket.id) {

            socket.emit(
                "errorMessage",
                "Sirf room host game start kar sakta hai."
            );

            return;
        }

        if (room.players.length !== 4) {

            socket.emit(
                "errorMessage",
                "Game start karne ke liye 4 players chahiye."
            );

            return;
        }

        startRound(roomCode);
    });


    // ======================================
    // MANTRI GUESS
    // ======================================

   socket.on("mantriGuess", ({ targetId }) => {

    const roomCode = socket.roomCode;

    if (!roomCode) return;

    const room = rooms.get(roomCode);

    if (!room || room.status !== "playing") {
        return;
    }

    const mantri = room.players.find(
        player => player.id === socket.id
    );

    if (!mantri || mantri.role !== "Mantri") {
        return;
    }

    const target = room.players.find(
        player => player.id === targetId
    );

    if (!target) {
        socket.emit(
            "errorMessage",
            "Invalid player."
        );
        return;
    }

    const chor = room.players.find(
        player => player.role === "Chor"
    );

    if (!chor) return;


    // =====================================
    // CORRECT GUESS
    // =====================================

    if (target.role === "Chor") {

        // Sabko unke role ke points
        room.players.forEach(player => {

            player.roundPoints =
                ROLE_POINTS[player.role];

            player.score +=
                player.roundPoints;
        });

        room.status = "result";

        io.to(roomCode).emit(
            "roundResult",
            {
                correct: true,

                mantriName: mantri.name,

                targetName: target.name,

                targetRole: target.role,

                message:
                    `${mantri.name} ne Chor ko sahi pakda!`
            }
        );
    }


    // =====================================
    // WRONG GUESS
    // =====================================

    else {

        const oldMantriName = mantri.name;
        const oldChorName = chor.name;

        // Role exchange
        mantri.role = "Chor";
        chor.role = "Mantri";

        // Naye roles ke according points
        mantri.roundPoints =
            ROLE_POINTS.Chor;

        chor.roundPoints =
            ROLE_POINTS.Mantri;


        // Baaki Raja/Sipahi ko bhi points
        room.players.forEach(player => {

            if (player.role === "Raja") {

                player.roundPoints =
                    ROLE_POINTS.Raja;

            }

            else if (player.role === "Sipahi") {

                player.roundPoints =
                    ROLE_POINTS.Sipahi;
            }
        });


        // Is round ke points total score me add
        room.players.forEach(player => {

            player.score +=
                player.roundPoints;
        });


        room.status = "result";

        io.to(roomCode).emit(
            "roundResult",
            {
                correct: false,

                mantriName: oldMantriName,

                targetName: target.name,

                targetRole: target.role,

                newMantriName: oldChorName,

                newChorName: oldMantriName,

                message:
                    `${oldMantriName} ka guess galat tha! ` +
                    `${oldChorName} ab Mantri ban gaya ` +
                    `aur ${oldMantriName} Chor ban gaya.`
            }
        );
    }


    // =====================================
    // FINAL ROLES + TOTAL SCORE
    // =====================================

    room.players.forEach(player => {

        io.to(player.id).emit(
            "finalRoles",
            {
                players: room.players.map(p => ({
                    name: p.name,
                    role: p.role,

                    // Is round ke points
                    roundPoints: p.roundPoints,

                    // Total points
                    totalScore: p.score
                }))
            }
        );

    });


    updateRoom(roomCode);

});


    // ======================================
    // NEXT ROUND
    // ======================================

    socket.on("nextRound", () => {

        const roomCode = socket.roomCode;

        if (!roomCode) return;

        const room = rooms.get(roomCode);

        if (!room) return;

        if (room.players[0].id !== socket.id) {
            return;
        }

        startRound(roomCode);
    });


    // ======================================
    // DISCONNECT
    // ======================================

    socket.on("disconnect", () => {

        console.log(
            "Player disconnected:",
            socket.id
        );

        const roomCode = socket.roomCode;

        if (!roomCode) return;

        const room = rooms.get(roomCode);

        if (!room) return;

        room.players = room.players.filter(
            player => player.id !== socket.id
        );

        if (room.players.length === 0) {

            rooms.delete(roomCode);

            console.log(
                `Room ${roomCode} deleted`
            );

            return;
        }

        if (room.status === "playing") {

            room.status = "waiting";

            room.players.forEach(player => {

                player.role = null;

                player.roundPoints = 0;
            });

            io.to(roomCode).emit(
                "errorMessage",
                "Ek player game se disconnect ho gaya."
            );
        }

        updateRoom(roomCode);
    });
});


// ==========================================
// SERVER START
// ==========================================

server.listen(PORT, () => {

    console.log("");
    console.log(
        "================================="
    );

    console.log(
        "   RAJA MANTRI ONLINE SERVER"
    );

    console.log(
        "================================="
    );

    console.log("");

    console.log(
        `Game running at: http://localhost:${PORT}`
    );

    console.log("");
});