import { todayLocal } from './domain/dates'
import { startApp } from './ui/app'
import './ui/styles.css'

startApp(document.getElementById('app')!, localStorage, () => todayLocal())
// Pide a iOS que no descarte los datos cuando falte espacio.
void navigator.storage?.persist?.()
