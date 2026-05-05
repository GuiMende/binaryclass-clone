import socket
import select
import sys
import threading

import paramiko


HOST = "72.60.255.224"
USERNAME = "root"
PASSWORD = ",VZywiF71Q,rbU9P?2dO"
LOCAL_HOST = "127.0.0.1"
LOCAL_PORT = 3307
REMOTE_HOST = "127.0.0.1"
REMOTE_PORT = 3306


def pump(client_sock: socket.socket, channel: paramiko.Channel) -> None:
    sockets = [client_sock, channel]
    try:
      while True:
          readable, _, _ = select.select(sockets, [], [], 1.0)
          if client_sock in readable:
              data = client_sock.recv(65536)
              if not data:
                  break
              channel.sendall(data)
          if channel in readable:
              data = channel.recv(65536)
              if not data:
                  break
              client_sock.sendall(data)
    finally:
        try:
            channel.close()
        finally:
            client_sock.close()


def main() -> int:
    ssh = paramiko.SSHClient()
    ssh.set_missing_host_key_policy(paramiko.AutoAddPolicy())
    ssh.connect(HOST, username=USERNAME, password=PASSWORD, timeout=15)

    transport = ssh.get_transport()
    if transport is None:
        raise RuntimeError("SSH transport indisponivel")

    server = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    server.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    server.bind((LOCAL_HOST, LOCAL_PORT))
    server.listen(20)
    print(f"Tunnel ativo em {LOCAL_HOST}:{LOCAL_PORT} -> {REMOTE_HOST}:{REMOTE_PORT}", flush=True)

    try:
        while True:
            client_sock, _ = server.accept()
            channel = transport.open_channel(
                "direct-tcpip",
                (REMOTE_HOST, REMOTE_PORT),
                client_sock.getpeername(),
            )
            thread = threading.Thread(target=pump, args=(client_sock, channel), daemon=True)
            thread.start()
    finally:
        server.close()
        ssh.close()


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except KeyboardInterrupt:
        sys.exit(0)
