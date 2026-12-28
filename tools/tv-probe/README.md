# TV probe

A small test app that measures what an LG TV offers to OpenTubeX: web engine, file access, storage, encryption, codecs, access to YouTube, and the connection between app and JS service. All results fit on one screen.

It sends one signed-out request type to YouTube and one to the public OpenTubeX sync server to see whether they answer. It does not send or store the results.

## Build

Needs Node.js 22 or newer.

```bash
npm ci
npm run probe:test
npm run probe:package
```

The package is written to `dist/`. LG's packaging tool is downloaded on demand and is not a project dependency, because it currently brings packages with known security issues.

## Install

The TV needs [Developer Mode](https://webostv.developer.lge.com/develop/getting-started/developer-mode-app). The computer must be on the same network.

The commands below are part of LG's tool `@webos-tools/cli`. To run one without installing the tool, put this in front of it:

```bash
npx --yes --package @webos-tools/cli@3.2.6 --
```

### Connect the TV (once)

1. In the Developer Mode app on the TV, turn on **Key Server** and leave the app open.
2. Register the TV. Choose `add`, name it `tv`, enter its IP address, port `9922` and user `prisoner`.

   ```bash
   ares-setup-device
   ```

3. Fetch the key. Enter the passphrase shown in the Developer Mode app, with exact upper and lower case.

   ```bash
   ares-novacom --device tv --getkey
   ```

4. Check the connection. It prints the TV's model and firmware.

   ```bash
   ares-device --system-info --device tv
   ```

### Install and start

```bash
ares-install --device tv dist/io.github.djordanfilms.mellonprobe_0.1.0_all.ipk
```

```bash
ares-launch --device tv io.github.djordanfilms.mellonprobe
```

Do not publish the TV's IP address or the Developer Mode passphrase.

## Read the results

1. Wait until the title says "finished". Press each arrow key, OK and Back once. The last line shows the recognised keys.
2. Take a photo of the screen.
3. Press Back twice to close the app, then open it again. The IndexedDB line must now show a higher launch number.
