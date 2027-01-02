# Woodshed 2.1.1

This update stops the buzzing in busy songs, lets Woodshed play much bigger ones, and fixes zooming and cutting.

- **No more buzzing with several loud tracks.** The limiter on the main mix used to distort when a few loud tracks played together. The new one stays clean and lets go sooner, so loud songs stay loud.
- **Much bigger songs.** Most effects need about half the processor power they did, instruments are lighter too, and tracks that are silent or muted rest until they are needed.
- **Help for songs that are still too big.** Woodshed gets some of the tracks ready in the background before you press Play, so that the song plays without crackling. With a very big song you may see a short wait the first time. Your song isn't changed by it. You can turn it off in Settings.
- **An honest CPU meter.** It now shows how busy the sound engine is, not only the processor as a whole, and it turns red when sound breaks off. Click it for details.
- **Zooming stays on the white line.** The zoom slider, Ctrl+= and Ctrl+-, and Ctrl+scroll all keep the playhead in the middle of the view. The audio editor and the piano roll do the same while the playhead is over the region you have open.
- **Cuts land at the white line, also while the song is playing.** Before, a cut made during playback landed where playback had started.
- **You can cut several times in a row.** Every press of Ctrl+T cuts whatever lies under the line on the track you are working on, in any order, without selecting a piece again.
- **Cut recordings keep their place.** Cutting or trimming an imported recording that has its own tempo no longer makes the later pieces play the wrong part.
- **You can reach any spot when zoomed out.** With smart snapping, the playhead and the scissors only snap when a grid line is close by. Hold Ctrl to turn snapping off.
- Paste and added loops now also go to the white line while the song is playing.

If you already have Woodshed, it offers this update by itself.

## Which file to download

| Your computer | File |
| --- | --- |
| Windows | `Woodshed-Setup.exe` |
| Mac with an M1 or newer chip | `Woodshed-Mac-Apple-Silicon.zip` |
| Older Mac with an Intel chip | `Woodshed-Mac-Intel.zip` |
| Ubuntu, Debian or Mint | `Woodshed-Linux.deb` |
| Other Linux | `Woodshed-Linux.tar.gz` |

Woodshed isn't signed with a paid certificate, so Windows and Mac warn you the first time. On Windows, choose **More info**, then **Run anyway**. On a Mac, open it once, then go to **System Settings > Privacy & Security** and choose **Open Anyway**.
