import { Component } from 'react';
import styles from './Coi.module.css';
import { Card } from 'react-bootstrap';
import { egAPICall, base_url } from '../Constant'

export class Coi extends Component {
  constructor(props) {
    super(props)

    this.state = {
      myprofile_data: [],
      data_is_loaded: false,
    }
  }

  componentDidMount() {
    let url = "/api/v2/userprofile?action=myaccount";
    let callback = (eg_this, resp) => {
      eg_this.setState({
        myprofile_data: resp.result.data.coi,
        data_is_loaded: true
      })
    }
    egAPICall(url, callback, this);
  }

  render() {
    return (
      <div className="row">
        <div className="col-12">
          {this.state.myprofile_data.map((data) => {
            return (
              <Card className={styles.coi_data_cards}>
                <Card.Body>
                  <div className="row">
                    <div className={`col-2 ${styles.coi_data_cards_img_container}`}>
                      <img className={`text-center ${styles.coi_data_cards_img}`} loading='lazy' src={`${base_url}${data[3]}`} alt='img'></img>
                    </div>
                    <div className={`col-10 ${styles.coi_data_cards_examname_container}`}>
                      <div className={styles.coi_data_cards_examname}>{data[1]}</div>
                    </div>
                  </div>
                </Card.Body>
              </Card>
            );
          })}
        </div>
      </div>
    )
  }
}


export default Coi










