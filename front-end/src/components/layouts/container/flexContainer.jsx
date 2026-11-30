import {useState} from 'react'

import collapse from '@/assets/collapse.png'
import '@/styles/component style/container.css'

export function Horizontal( { contents, ContentType, label, focus } ) {
	const [isVertical, setIsVertical] = useState(true)
	return (
		<div className="Fcontainer">
			<div className="labelTag"
				 onClick={() => setIsVertical(s => !s)}> 
				<p> {label} </p>
				<img src={collapse}/>
			</div>
			<div className={isVertical ? "HLayout" : "boxedLayout"}>

				{(contents && contents[0]?.id !== undefined) 
					 ? ( contents.map(o => (
					<ContentType object={o.object} key={o.id} isVertical = {isVertical} callback={focus}/>
				)) ) : "no content"}

			</div>
		</div>
	)
}