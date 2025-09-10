import dgram from "dgram";

const ID_UNCONNECTED_PING = 0x01;
const ID_UNCONNECTED_PONG = 0x1c;
const MAGIC = Buffer.from([
  0x00, 0xff, 0xff, 0x00,
  0xfe, 0xfe, 0xfe, 0xfe,
  0xfd, 0xfd, 0xfd, 0xfd,
  0x12, 0x34, 0x56, 0x78,
]);

function getRandomInt(max) {
  return Math.floor(Math.random() * max);
}

export async function unconnectedPing(host, port) {
  return new Promise((resolve, reject) => {
    const socket = dgram.createSocket("udp4");
    let closed = false;

    const safeClose = () => {
      if (!closed) {
        closed = true;
        socket.close();
      }
    };

    const buffer = Buffer.alloc(1 + 8 + MAGIC.length + 8);
    let offset = 0;
    buffer.writeUInt8(ID_UNCONNECTED_PING, offset); offset += 1;
    buffer.writeBigUInt64LE(BigInt(getRandomInt(100000)), offset); offset += 8;
    MAGIC.copy(buffer, offset); offset += MAGIC.length;
    buffer.writeBigUInt64LE(BigInt(730730), offset);

    socket.send(buffer, port, host, (err) => {
      if (err) {
        safeClose();
        return reject(err);
      }
    });

    socket.once("message", (msg) => {
      try {
        const pid = msg.readUInt8(0);
        if (pid !== ID_UNCONNECTED_PONG) {
          safeClose();
          return resolve(false);
        }

        const magic = msg.subarray(17, 33);
        if (!magic.equals(MAGIC)) {
          safeClose();
          return resolve(false);
        }

        const length = msg.readUInt16BE(33);
        if (length === 0) {
          safeClose();
          return resolve(false);
        }

        const serverData = msg.subarray(35, 35 + length).toString("utf8");
        const info = serverData.split(";");

        if (info.length === 0 || info[0] !== "MCPE") {
          safeClose();
          return resolve(false);
        }

        safeClose();
        resolve(info);
      } catch (e) {
        safeClose();
        reject(e);
      }
    });

    socket.once("error", (err) => {
      safeClose();
      reject(err);
    });

    setTimeout(() => {
      safeClose();
      resolve(false);
    }, 1000);
  });
}
