import { MUSIC_DIR } from '../config.js';

function createSong(fileName) {
    const song = document.createElement("audio");
    song.src = MUSIC_DIR + fileName;
    song.type = "audio/mpeg";
    song.loop = true;
    // TODO: add a way to manage music volume
    return song;
}

let currSong = createSong("titleSong.m4a");
currSong.autoplay = true;

export function playMusic(gameState) {
    if (currSong && gameState.music && gameState.music == currSong.songName) {
        return;
    }
    if (currSong) {
        currSong.pause();
        currSong = null;
    }
    if (gameState.music) {
        currSong = createSong(gameState.music);
        currSong.songName = gameState.music;
        currSong.load();
        currSong.play();
    }
}
