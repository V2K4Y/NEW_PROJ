import React, { Component } from 'react'
import './GibbonFormContainer.css'
import Icon from '../../../assets/form_top_element.png'
import MobileForm from '../../general_components/mobile/MobileForm'

function importAll(r) {
    let images = {};
    r.keys().forEach((item) => { images[item.replace('./', '')] = r(item); });
    return images
}

const images = importAll(require.context('../../../assets', false, /\.(png|jpe?g|svg)$/));
const time = new Date().getMonth();
// Adding offer ribbon image
const MOBILE_CHANGING_IMG_RIBBON_ARRAY = [
    images['1.png'].default,
    images['2.png'].default,
    images['3.png'].default,
    images['4.png'].default,
    images['5.png'].default,
    images['6.png'].default,
    images['7.png'].default,
    images['8.png'].default,
    images['9.png'].default,
    images['10.png'].default,
    images['11.png'].default,
    images['12.png'].default
]
const FORM_TOP_ELEMENT_TEXT_ARRAY = [
    ['Master Minds', '4 Lakh+'],
    ['MCQ Zone', '2.75 Lakh+'],
    ['Tayari Adda', '10 Lakh+'],
    ['Parth Academy', '8 Lakh+'],
    ['Target with PS Parihar', '9.75 Lakh+'],
    ['VS Classes', '5 Lakh+']
]

class GibbonFormContainer extends Component {
    constructor(props) {
        super(props)
        this.state = {
            text_idx: 0,
            ribbon_image_idx: '',
        }
    }

    componentDidMount() {
        this.timeout = setInterval(() => {
            let current_idx = this.state.text_idx;
            this.setState({ text_idx: current_idx + 1 });
        }, 3000);
    }

    componentDidUnmount() {
        clearInterval(this.timeout);

    }

    componentWillMount() {
        this.setState({ ribbon_image_idx: MOBILE_CHANGING_IMG_RIBBON_ARRAY[time] })
    }


    render() {
        return (
            <div id="get_started">
                <div className='form_main-container'>
                    <div className="wrapper_form">
                        <div className='form_top_element' >
                            <img src={Icon} alt='brand' className='img' />
                            <p className='content_xyz' >{FORM_TOP_ELEMENT_TEXT_ARRAY[this.state.text_idx % FORM_TOP_ELEMENT_TEXT_ARRAY.length][0]}<br />
                                <span className='static'> has earned </span> <span className='dynamic1'>{FORM_TOP_ELEMENT_TEXT_ARRAY[this.state.text_idx % FORM_TOP_ELEMENT_TEXT_ARRAY.length][1]}</span><br />
                                <span className='static'>with</span> <span className='dynamic2'>Gibbon</span></p>
                        </div>
                        <img src={this.state.ribbon_image_idx} alt='ribbon' className="ribbon ribbon_img" />
                        <h1 className='form_heading'>Yes, I’d Like To Start My Online Educational Academy</h1>
                        <MobileForm/>
                    </div>
                </div>
            </div>
        )
    }
}

export default GibbonFormContainer

