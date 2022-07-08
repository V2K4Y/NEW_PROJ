import { Component } from 'react';
import DesktopForm from '../../general_components/desktop/DesktopForm';
import DesktopformImg from '../../../assets/desktopform_img.jpg';
import './DesktopCoachingForm.css';

const WHY_GIBBON_SOLUTION_COACHING_CHANGING_TEXT_ARRAY = ['Center', 'Institute', 'Business', 'Classes']
const path_name = window.location.pathname
class DesktopCoachingForm extends Component {
    constructor(props) {
        super(props)
        this.state = {
            text_idx: 0
        }
    }

    componentDidMount() {
        this.timeout = setInterval(() => {
            let currentIdx = this.state.text_idx;
            this.setState({ text_idx: currentIdx + 1 });
        }, 3000);
    }

    componentDidUnmount() {
        clearInterval(this.timeout);

    }

    render() {

        return (
            // id="get_started" is used here so that user can be directly directed to this section when #get_started appended to the url.
            <div id="get_started" className="row desktop_main_container desktop_coaching_form_container">
                <div className="col-6">
                    <p className="desktop_coaching_form_heading" style={{ textAlign: "left", display: path_name === '/coaching' ? 'block' : 'none' }}>
                        <span style={{ color: "#030303" }}>Start Your<br /></span> Online Coaching {WHY_GIBBON_SOLUTION_COACHING_CHANGING_TEXT_ARRAY[this.state.text_idx % WHY_GIBBON_SOLUTION_COACHING_CHANGING_TEXT_ARRAY.length]} <br />
                        <span style={{ color: "#030303" }}>in Just</span>  30 Minutes
                    </p>
                    <p className="desktop_coaching_form_heading" style={{ textAlign: "left", display: path_name === '/school' ? 'block' : 'none' }}>
                        <span style={{ color: "#030303" }}>Let's get your<br /></span> School<br />
                        <span style={{ color: "#030303" }}>Future-Ready in just</span>  30 Minutes
                    </p>
                    <img src={DesktopformImg} loading="lazy" alt='desktopform_img' />
                </div>
                <div className="col-6 coaching_form">
                    <DesktopForm
                        selectmenu_height="2.3em"
                        form_label_fontsize="1em"
                        form_label_marginbottom="0.3%"
                        desktop_form_submit_button_width="40%"
                        desktop_form_submit_button_left="28%"
                        desktop_form_submit_button_margintop="1em"
                        form_remarks_margintop="1%"
                        formend_heading_fontsize="1em"
                        formend_heading_left="-3%"
                    />
                </div>
            </div>
        )
    }
}

export default DesktopCoachingForm
