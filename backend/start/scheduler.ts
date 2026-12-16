/*
|--------------------------------------------------------------------------
| Scheduler
|--------------------------------------------------------------------------
|
| Programación de los jobs periódicos. Se registra al arrancar el servidor web
| (ver los preloads de `adonisrc.ts`) y la ejecuta el worker (`queue:work`).
|
*/

import EnqueueOverdueNotices from '#jobs/enqueue_overdue_notices'

await EnqueueOverdueNotices.schedule({})
  .id('overdue-notices')
  .cron('0 8 * * *')
  .timezone('Europe/Madrid')
  .run()
