import {useState, useEffect} from 'react'
import { login } from '@/services/auth'
import { signUp, authMe, getServices, getWorkers } from '@/services/leave'

import Field from '@/components/buttons and fields/input'
import Button from '@/components/buttons and fields/button'

import '@/styles/auth.css'

export function Sign_in({on_switch, onSuccess, changePSWD}) {
	const [email, setEmail] = useState('')
	const [pswd, setPswd] = useState('')
	const [error, setError] = useState(null)
	const [loading, setLoading] = useState(false)

	async function handleSubmit() {
		setError(null)
		setLoading(true)

		try {
			await login(email, pswd)
			const user = await authMe({mail_ : email})
			onSuccess?.(user)
		} catch (err) {
			setError(err.response?.data?.message || 'Login failed')
		} finally {
			setLoading(false)
		}
	}

	return (
		<form className="sign_field">
			<Field name="email"
					label="email"
					type="text"
					onChange={ e => setEmail(e.target.value)}
			/>
			<Field name="pswd"
					label="password"
					type="password"
					onChange={ e => setPswd(e.target.value)}
			/>

			{ error && <p> {error} </p>}

			<Button className="action"
					shown={loading ? "loading..." : "confirm"}
					type="submit"
					disabled={loading}
					callback={handleSubmit}
			/>
			<div className="alternatives">
				<a id="forgot1"
					href=""
					onClick={(e) => {
						e.preventDefault()
						changePSWD()
					}}
				> 
					forgot password?
				</a>

				<a id="new"
					href=""
					onClick={(e) => {
						e.preventDefault()
						on_switch()
					}}
				>
					sign_up? 
				</a>
			</div>
		</form>
	)
}

export function Sign_up({className, onSuccess, on_switch, changePSWD}) {
	let classes = "sign_field " + className

	const [serviceList, setServiceList] = useState([])
	const [superiorList, setSuperiorList] = useState([])

	const [step, setStep] = useState(false)

	const [name, setName] = useState('')
	const [firstname, setFirstname] = useState('')
	const [phone, setPhone] = useState('')
	const [email, setEmail] = useState('')

	const [regime, setRegime] = useState('civil')
	const [service, setService] = useState(1)
	const [post, setPost] = useState('')
	const [decision, setDecision]  = useState(Boolean)
	const [superior, setSuperior] = useState(null)
	const [confirmPswd, setConfirmPswd] = useState('')
	const [pswd, setPswd] = useState('')

	const [error, setError] = useState(null)
	const [loading, setLoading] = useState(false)

	useEffect(() => {
	  let active = true // stops a late response from updating an unmounted component

	  async function load() {
	    if (document.hidden) return // skip while the tab isn't visible
	    try {
	      const data = await getServices()
	      if (active) setServiceList(data ?? [])
	    } catch (err) {
	      console.error(err)
	    }
	  }

	  load()
	  const id = setInterval(load, 30000)
	  window.addEventListener('focus', load)

	  return () => {
	    active = false
	    clearInterval(id)
	    window.removeEventListener('focus', load)
	  }
	}, [])

	useEffect(() => {
		let active = true

		async function load() {
	    if (document.hidden) return // skip while the tab isn't visible
	    try {
	      let data = await getWorkers({service_id : service})
	      data.push({id_ : null, name_ : 'none', firstname_ : ''})
	      if (active) setSuperiorList(data ?? [])
	    } catch (err) {
	      console.error(err)
	    }
	  }

	  load()
	  const id = setInterval(load, 30000)
	  window.addEventListener('focus', load)

	  return () => {
	    active = false
	    clearInterval(id)
	    window.removeEventListener('focus', load)
	  }
	}, [service])

	async function handleSubmit(e) {
		e.preventDefault()
		if (pswd !== confirmPswd) {
			console.log("check your password")
			return	
		}

		let sup = (superior == "") ? null : superior
		const newUser = {
			'name_' : name,
			'firstname_' : firstname,
			'phone_' : phone,
			'mail_' : email,
			'regime_' : regime,
			'service' : service,
			'poste' : post,
			'decisional_power' : decision,
			'superior_id' : sup,
			'password' : pswd
		}

		try {
			const user = await signUp(newUser)
			onSuccess?.(user)
		} catch (err) {
			console.log(err)
		}
	}

	const step1 = <div key="step1">
		<h3> enter your personal information </h3>
			
			<Field name="name"
					label="name"
					type="text"
					value={name}
					onChange={ e => setName(e.target.value)}
			/>
			<Field name="firstname"
					label="first name"
					type="text"
					value={firstname}
					onChange={ e => setFirstname(e.target.value)}
			/>
			<Field name="phone"
					label="phone"
					type="tel"
					onChange={ e => setPhone(e.target.value)}
			/>
			<Field name="email"
					label="email"
					type="email"
					value={email}
					onChange={ e =>  setEmail(e.target.value)}
			/>
			<Button className="action"
					shown="next step"
					callback={() => setStep(true)}
			/>
	</div>

	const step2 = <div key="step2">
		<h3> enter your professional informations </h3>

			<Field	name="service"
					label="service"
					type="select"
					options={serviceList.map(o => (
							{value : o.service_id, label : o.service_initials}
						))}
					onChange={ e => {
							const v = e.target.value
							setService(v === '' ? null : Number(v))
						}
					}
			/>
			<Field name="regime"
					label="regime"
					type="select"
					options={[
						{value : 'civil', label : 'civilian'},
						{value : 'military', label : 'military'},
					]}
					onChange={ e => setRegime(e.target.value)}
			/>
			<Field name="post"
					label="post"
					type="text"
					onChange={ e => setPost(e.target.value)}
			/>

			<p> do you have the rigths to validate your underlings leave permit?</p>

			<Field name="decision"
					label="decision on permits"
					type="select"
					options={[
						{value : false, label : 'no'},
						{value : true, label : 'yes'},
					]}
					onChange={ e => setDecision(e.target.value === "true")}
			/>

			<Field	name="superior"
					label="superior"
					type="select"
					options={superiorList
						?.sort((a, b) => {
							    if (a.id_ == null) return b.id_ == null ? 0 : -1
							    if (b.id_ == null) return 1
							    return a.id_.localeCompare(b.id_)
							})
						?.map(o => (
							{value : o.id_, label : `${o.name_} ${o.firstname_}`}
						))}
					onChange={ e => {
							const v = e.target.value
							setSuperior(v)
						}
					}
			/>

			<Field name="pswd"
					label="password"
					type="password"
					onChange={ e => setPswd(e.target.value)}
			/>

			<Field name="confirm"
					label="confirm password"
					type="password"
					onChange={ e => setConfirmPswd(e.target.value)}
			/>

			<Button className="action"
					shown="confirm"
					callback={handleSubmit}
			/>
	</div>

	return (
		<div className={classes}>
			<div className="steps">
				<Button className={step ? "" : "actif"}
						callback={() => setStep(false)}
						shown="step 1"/>
				<Button className={step ? "actif" : ""}
						callback={() => setStep(true)}
						shown="step 2"/>
			</div>

			{step ? step2 : step1}

			<br/>
			<div className="alternatives">
				<a id="forgot"
					href=""
					onClick={(e) => {
						e.preventDefault()
						changePSWD()
					}}
				> 
					forgot password?
				</a>

				<a id="new"
					href=""
					onClick={(e) => {
						e.preventDefault()
						on_switch()
					}}
				>
					sign_in? 
				</a>
			</div>
		</div>
	)
}