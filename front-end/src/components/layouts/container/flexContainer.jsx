import {useState} from 'react'

import collapse from '@/assets/collapse.png'
import '@/styles/component style/container.css'

export function Horizontal( { contents, ContentType, label, focus, contentToogle, toogle, active } ) {
	const [isVertical, setIsVertical] = useState(true)

	const isEmpty = !contents?.length ||
				  contents.every(o => !o?.object || Object.keys(o.object).length === 0);

	return (
		<div className="Fcontainer">
			<div className="labelTag"> 
				<div className="containerHead">
					<p> {label} </p>
					{contentToogle 
									? contentToogle?.map(o => (
											<div  className={active == o?.toogleItem ? "optionFilter activeOption" : "optionFilter"}
												  key={o?.header}
												  onClick={() => o?.toogle(o?.toogleItem)}>
												<p> {o?.header} </p>
											</div>
											))
									: ""
					}
					<img src={collapse}
						 onClick={() => setIsVertical(s => !s)}/>
				</div>
			</div>
			<div className={isVertical ? "HLayout" : "boxedLayout"}>

				{!isEmpty
					 ? ( contents?.map(o => (
					<ContentType object={o.object} key={o.id} isVertical = {isVertical} callback={focus}/>
				)) ) : "no content"}

			</div>
		</div>
	)
}