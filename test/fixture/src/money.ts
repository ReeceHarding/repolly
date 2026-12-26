// A package that is not installed, a missing environment variable, and a copy that lives in another package.
import axios from 'axios'
import { formatVnd } from '@sample/shared'

export const api = axios.create({ baseURL: process.env.API_URL! })
const nf = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' })

export const toMoney = (value: number) => nf.format(value)
export const priceTag = (value: number) => formatVnd(value) + ' / month'
