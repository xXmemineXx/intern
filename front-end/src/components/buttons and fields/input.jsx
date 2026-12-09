
import {useState, useEffect, useRef} from 'react'
import Button from '@/components/buttons and fields/button'

import {useHorizontalWheel} from '@/hooks/clickEvent'

import '@/styles/component style/text_input.css'
import showen from '@/assets/show.png'
import hidden from '@/assets/hidden.png'

export default function Text_input(in_type) {
	const [items, setItems] = useState([])
	const [show, setShow] = useState(false)

	const ref = useRef(null)

	useHorizontalWheel(ref)

	let plc

	if (in_type.placeholder === undefined) {
		plc = ""
	} else {
		plc = in_type.placeholder
	}
	
	const [code, setCode] = useState('+261')
	const [number, setNumber] = useState('')

	function updatePhone(newCode, newNumber) {
		setCode(newCode)
		setNumber(newNumber)
		in_type.onChange?.({ target: { value: newCode + newNumber } })
	}

	const inputRef = useRef(null)
	const itemsRef = useRef([])
	itemsRef.current = items

	useEffect(() => {
		// free the preview URLs when the component disappears
		return () => itemsRef.current.forEach(i => i.preview && URL.revokeObjectURL(i.preview))
	}, [])

	function notifyFiles(next) {
		in_type.onChange?.({ target: { name: in_type.name, value: next.map(i => i.file) } })
	}

	function addFiles(e) {
		const added = Array.from(e.target.files).map(file => ({
			id: `${Date.now()}-${Math.random()}`,
			file,
			preview: file.type.startsWith('image/') ? URL.createObjectURL(file) : null,
		}))
		const next = [...items, ...added]
		setItems(next)
		notifyFiles(next)
		e.target.value = '' // allows picking the same file again
	}

	function removeItem(id) {
		const item = items.find(i => i.id === id)
		if (item?.preview) URL.revokeObjectURL(item.preview)
		const next = items.filter(i => i.id !== id)
		setItems(next)
		notifyFiles(next)
	}

	if (in_type.type == "password") {
		return (
			<div className="in_holder">
				<label htmlFor={in_type.name}> {in_type.label} </label>
				<input type={show ? "text" : "password"} 
						value={in_type.value}
						name={in_type.name} 
						placeholder={plc}
						className="input"
						onChange={in_type.onChange}>
				</input>
				<button className="hide"
						onClick={ (e) => {
							e.preventDefault()
							setShow(s => !s)
						} }>
					<img src={show ? showen : hidden}/>
				</button>
			</div>
		)
	} else if (in_type.type == "tel") {

		const phoneCodes = [
			{ value: '+261', label: '🇲🇬 +261 Madagascar' },
			{ value: '+262', label: '🇷🇪 +262 Réunion' },
			{ value: '+230', label: '🇲🇺 +230 Maurice' },
			{ value: '+269', label: '🇰🇲 +269 Comores' },
			{ value: '+33',  label: '🇫🇷 +33 France' },
			{ value: '+32',  label: '🇧🇪 +32 Belgique' },
			{ value: '+41',  label: '🇨🇭 +41 Suisse' },
			{ value: '+1',   label: '🇺🇸 +1 États-Unis / Canada' },
			{ value: '+44',  label: '🇬🇧 +44 Royaume-Uni' },
			{ value: '+49',  label: '🇩🇪 +49 Allemagne' },
			{ value: '+27',  label: '🇿🇦 +27 Afrique du Sud' },
			{ value: '+86',  label: '🇨🇳 +86 Chine' },
			{ value: '+91',  label: '🇮🇳 +91 Inde' },
		]

		return (
			<div className="phone">
				<select className="dropDown"
						onChange={e => updatePhone(e.target.value, number)}>
					{phoneCodes.map(o => (
						<option key={o.value} value={o.value} 
								className="dropDown">
							{o.label}
						</option>
					))}
				</select>
				<div className="in_holder">
					<label htmlFor={in_type.name}> {in_type.label} </label>
					<input className="input"
							type={in_type.type}
							pattern="[0-9 ]{9,10}"
							maxLength={9}
							value={number}
							inputMode="numeric"
							onChange={e => updatePhone(code, e.target.value.replace(/\D/g, ''))}>
					</input>
				</div>
			</div>
		)
	} else if (in_type.type == "select")  {
		return (
			<div className="in_holder">
				<label htmlFor={in_type.name}> {in_type.label} </label>
				<select className="input" id={in_type.name} name={in_type.name} value={in_type.value} onChange={in_type.onChange}>
					{in_type.options
					?.map(o => (
						<option key={o.value} value={o.value} className="input">
							{o.label}
						</option>
					))}
				</select>
			</div>
		)
	} else if (in_type.type == "file") {
		return (
			<div className="fileHolder">
				<input ref={inputRef}
						type="file"
						multiple
						hidden
						accept={in_type.accept}
						onChange={addFiles} />
				<p className="newFile" type="button" onClick={() => inputRef.current.click()}>
					{in_type.label ?? "Add files"}
				</p>
				<div className="strip" ref={ref}>
					{items.map((item) => (
						<div key={item.id} className="thumb">
							{item.preview ? (
								<img src={item.preview} alt={item.file.name} />
							) : (
								<div className="file-icon">
									{item.file.name.split(".").pop().toUpperCase()}
								</div>
							)}
							<p type="button" className="remove" onClick={() => removeItem(item.id)}>
								×
							</p>
						</div>
					))}
				</div>
			</div>
		)
	} else if (in_type.type == "date") {
		return (
			<div className="in_holder">
				<label htmlFor={in_type.name}> {in_type.label} </label>
				<input className="input"
						type="date"
						name={in_type.name}
						value={in_type.value ?? ''}
						min={in_type.min}
						max={in_type.max}
						onChange={in_type.onChange} />
			</div>
		)
	} else if (in_type.type == "balance") {
		return (
			<div className="balance_holder">
				<label htmlFor={in_type.name}> {in_type.label} </label>
				<input className="input"
						
				/>
			</div>
		)
	}

	return (
		<div className="in_holder">
			<label htmlFor={in_type.name}> {in_type.label} </label>
			<input 	className="input"
					type={in_type.type}
					name={in_type.name}
					value={in_type.value}
					placeholder={plc}
					onChange={in_type.onChange}>
			</input>
		</div>
	)
}