# Cómo subir cambios al repositorio

El servidor publica datos nuevos en `main` cada hora (commits
`datos: actualización horaria`). Por eso GitHub puede tener commits que todavía
no están en tu computador, y rechaza el `push` hasta que los descargues.

## Pasos

1. Antes de empezar, descarga lo último:

   ```bash
   git pull --rebase
   ```

2. Haz tus cambios y guárdalos en un commit:

   ```bash
   git add ruta/del/archivo
   git commit -m "Describe el cambio"
   ```

3. Justo antes de subir, descarga otra vez y sube:

   ```bash
   git pull --rebase
   git push
   ```

Haz siempre el commit antes del `git pull --rebase`: el comando no funciona si
hay archivos modificados sin commit.

## Si GitHub rechaza el push

Tu trabajo no se pierde. Repite el paso 3.

## Si aparece un conflicto

Ocurre cuando dos commits cambian las mismas líneas de un archivo o la misma
imagen. Para cancelar y volver a como estabas antes del `pull`:

```bash
git rebase --abort
```

Para resolverlo, corrige los archivos que indique `git status` y luego:

```bash
git add ruta/del/archivo
git rebase --continue
git push
```

Para evitar conflictos, no edites a mano los archivos de `data/`: los genera la
actualización automática.

## Configuración opcional

Para que `git pull` y el botón de sincronizar de VS Code usen siempre rebase en
este repositorio:

```bash
git config pull.rebase true
```

## Otros documentos

- [Operación del servidor](OPERACION_SERVIDOR.md)
- [Perfil de datos](PERFIL_DATOS.md)
