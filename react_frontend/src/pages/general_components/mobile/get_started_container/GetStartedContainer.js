import { Component } from 'react'
import styles from './GetStartedConatainer.module.css'
import GetStartedText from '../get_started_text/GetStartedText'

class GetStartedContainer extends Component {
    constructor(props) {
        super(props);

        this.width = window.innerWidth;
        this.style_get_started = {
            get_started_text: { background: 'white', color: '#F0502E' },
            get_started_arrow: { color: '#F0502E' }
        }
    }
    render() {
        const is_mobile = this.width <= 992;
        return (
            <>
                {
                    <div className={` ${is_mobile ? `row ${window.location.pathname === '/ppc' ? styles.get_started_parent : ''}` : styles.desktop_get_started_parent} `}>
                        <div className={`${is_mobile ? styles.get_started_v2_container : styles.desktop_get_started_v2_container}`}>
                            {
                                is_mobile ?
                                    <div className={styles.get_started_v2_heading}>Want to see how Gibbon can  <br />help you Start your Educational Platform?</div>
                                    :
                                    <div className={styles.desktop_get_started_v2_heading}>Want to see how Gibbon can help you start your <br /> Educational Platform?</div>
                            }
                            <GetStartedText get_started_text_style={this.style_get_started.get_started_text} get_started_arrow_style={this.style_get_started.get_started_arrow} />
                        </div>
                    </div>
                }
            </>
        )
    }
}

export default GetStartedContainer;
