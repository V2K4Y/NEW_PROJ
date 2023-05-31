import { Component } from 'react'
import { BsFillArrowRightCircleFill } from "react-icons/bs"
import styles from './GetStartedText.module.css'
import PPCFormModal from '../../../ppc/mobile/ppc_form_modal/PPCFormModal'

class GetStartedText extends Component {
    constructor(props) {
        super(props)
        this.width = window.innerWidth;
        this.state = {
            toggle_ppc_form_modal_get_started: false
        }
    }


    togglePPCModalForm = () => {
        this.setState({ toggle_ppc_form_modal_get_started: !this.state.toggle_ppc_form_modal_get_started });
    }

    render() {
        const is_mobile = this.width <= 992;
        return (
            <>
                {
                    is_mobile ?
                        <div className="get_started_text_container">
                            {window.location.pathname === '/ppc' ?
                                <div className={styles.started_text} style={this.props.get_started_text_style} onClick={() => { this.togglePPCModalForm() }}>
                                    <div>Get Started</div><div className={styles.get_started_arrow_icon} style={this.props.get_started_arrow_style}><BsFillArrowRightCircleFill /></div>
                                </div>
                                :
                                <a href="#get_started" className={styles.started_text} style={this.props.get_started_text_style}>
                                    <div>Get Started</div><div className={styles.get_started_arrow_icon} style={this.props.get_started_arrow_style}><BsFillArrowRightCircleFill /></div>
                                </a>
                            }
                        </div>
                        :
                        <div className={styles.desktop_get_started_text_container}>
                            <a href="#get_started" className={styles.desktop_started_text} style={this.props.get_started_text_style}>
                                <div style={this.props.get_started_text_style}>Get Started</div><div className={styles.desktop_get_started_arrow_icon} style={this.props.get_started_arrow_style}><BsFillArrowRightCircleFill /></div>
                            </a>
                        </div>
                }
                {this.state.toggle_ppc_form_modal_get_started ? <PPCFormModal formToggle={this.togglePPCModalForm} /> : null}
            </>
        )
    }
}

export default GetStartedText;