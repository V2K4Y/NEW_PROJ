import { Component } from 'react'
import styles from './GetStartedConatainer.module.css'
import GetStartedText from '../get_started_text/GetStartedText'

class GetStartedContainer extends Component {
    constructor(props) {
        super(props);

        this.style_get_started = {
            get_started_text: { background: 'white', color: '#F0502E' },
            get_started_arrow: { color: '#F0502E' }
        }
    }
    render() {
        return (
            <div className={`row ${window.location.pathname === '/ppc' ? styles.get_started_parent : ''}`}>
                <div className={styles.get_started_v2_container}>
                    <div className={styles.get_started_v2_headingg}>Want to see how Gibbon can  <br />help you Start your Educational Platform?</div>
                    <GetStartedText get_started_text_style={this.style_get_started.get_started_text} get_started_arrow_style={this.style_get_started.get_started_arrow} />
                </div>
            </div>
        )
    }
}

export default GetStartedContainer;
