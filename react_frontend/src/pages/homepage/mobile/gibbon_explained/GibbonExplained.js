import { Component } from 'react'
import GibbonLine from '../GibbonLine'
import './GibbonExplained.css'
import mobile_img from "./assets/gibbon_mobile.png"

class GibbonExplained extends Component {
    render() {
        return (
            <div className='row gibbon_explained'>
                <div className='col-12'>
                    <p className="gibbon_explained_heading"><span style={{ color: "#F0512C" }}>Gibbon</span> Explained<br /> in a Few Minutes</p>
                    <div>
                        <GibbonLine />
                        <img src={mobile_img} alt='mobile_img' loading='lazy' style={{ width: '95%', display: 'block', marginLeft: 'auto', marginRight: 'auto' }} />
                    </div>
                </div>
            </div>
        )
    }
}

export default GibbonExplained