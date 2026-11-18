import {useState} from 'react'

export function Horizontal( { contents, ContentType, label } ) {
	const [isVertical, setIsVertical] = useState(true)
	return (
		<div className={isVertical ? "VLayout" : "boxedLayout"}>
			<p onClick={() => setIsVertical(s => !s)}> {label} </p>
			{contents.map(o => (
				<ContentType object={o.object} key={o.key} />
			))}
		</div>
	)
}