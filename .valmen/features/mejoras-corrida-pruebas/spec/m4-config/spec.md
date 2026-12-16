# m4 — La integración acepta config.yaml con la aprobación de una persona

Dominio de las reglas de integración (`packages/engine/src/integration-rules.ts:40-55`) y de `valmen journey worktree integrate`.

### Requirement: R-CFG-001 — La integración DEBE aceptar un cambio de `.valmen/config.yaml` o `.valmen/routing.yaml` solo con la aprobación de una persona

`valmen journey worktree integrate --id <ID> --aprueba-config --actor <persona> --quote "<frase>"` integra la rama aunque cambie esos dos archivos. La frase queda en el ticket y en el mensaje del commit de integración. Sin `--aprueba-config`, todo sigue como hoy: se rechaza.

#### Scenario: Ticket A de SaiOpenCloud
- **GIVEN** una rama que agrega nombres a `qa-agent.env-passthrough` en `.valmen/config.yaml`
- **WHEN** el orquestador integra con `--aprueba-config --actor develop.av97 --quote "Integro con tu autorización (Recomendado)"`
- **THEN** la integración pasa, y el commit y el ticket citan al actor y su frase

### Requirement: R-CFG-002 — El camino de aprobación NO DEBE abrirse a credenciales ni al registro de delegaciones

Con `--aprueba-config`, los archivos de `SENSITIVE_PATH_PATTERNS` y los de `.valmen/delegations/` se siguen rechazando. Una sesión desatendida tampoco puede usar la opción.

#### Scenario: Rama con un .env
- **GIVEN** una rama que cambia `.valmen/config.yaml` y un `.env`
- **WHEN** se integra con `--aprueba-config`
- **THEN** se rechaza por el `.env`
